/**
 * Session-log scanner.
 *
 * The durable log is the source of truth for token usage. Each Session stores
 * one row per billed assistant message, and a Session whose log did not grow
 * (same event count and byte size) is skipped on the next scan. The scan is
 * incremental by construction: appends only grow the log, and a shrink (crash
 * repair) forces a re-read of that Session.
 *
 * Inherited events are skipped. A forked or seeded Session carries a copy of
 * its parent's prefix, and counting that prefix again would double-bill it.
 *
 * @module @kara/dsh-token-usage/scanner
 */
export function createScanner({ persistence, query, store, logger }) {
  let running = false;
  const state = {
    state: 'idle',
    startedAt: 0,
    finishedAt: 0,
    sessions: 0,
    done: 0,
    messages: 0,
    errors: 0,
    total: 0,
  };

  async function run() {
    if (running) return state;
    running = true;
    state.state = 'running';
    state.startedAt = Date.now();
    state.finishedAt = 0;
    state.sessions = 0;
    state.done = 0;
    state.messages = 0;
    state.errors = 0;

    try {
      const snapshots = await persistence.list();
      state.total = snapshots.length;
      state.sessions = snapshots.length;

      for (const snapshot of snapshots) {
        const id = snapshot?.header?.id;
        if (typeof id !== 'string') {
          state.done += 1;
          continue;
        }
        try {
          const stored = store.sessionOf(id);
          if (
            stored !== undefined &&
            number(snapshot.sizeBytes) > 0 &&
            stored.sizeBytes === number(snapshot.sizeBytes)
          ) {
            state.done += 1;
            continue;
          }
          const read = await readSession(id);
          const boundary = inheritedBoundary(read.events, read.inherited);
          const rows = rowsOf(id, read.events, boundary);
          store.replaceSession(
            id,
            { eventCount: snapshot.eventCount, sizeBytes: snapshot.sizeBytes },
            rows,
            read.lastSeq,
          );
          state.messages += rows.length;
        } catch (error) {
          state.errors += 1;
          logger?.warn?.(`scan skipped ${id}: ${error?.message ?? error}`);
        }
        state.done += 1;
        // Yield so a large corpus never blocks a live turn for long.
        await new Promise((resolve) => setImmediate(resolve));
      }

      state.state = 'ready';
      state.finishedAt = Date.now();
      store.markScanned(state.finishedAt);
      store.saveNow();
      return state;
    } catch (error) {
      state.state = 'error';
      state.finishedAt = Date.now();
      logger?.warn?.(`scan failed: ${error?.message ?? error}`);
      throw error;
    } finally {
      running = false;
    }
  }

  /**
   * Read one Session's events, preferring the raw persistence handle and
   * falling back to the query service when the stored format needs migration.
   *
   * @param {string} id
   * @returns {Promise<{ events: readonly object[], inherited: number, lastSeq: number }>}
   */
  async function readSession(id) {
    let events;
    let inherited = 0;
    try {
      const handle = await persistence.open(id, 'read');
      try {
        const result = await handle.read();
        events = result?.events ?? [];
        inherited = number(handle.inheritedEventCount);
      } finally {
        await handle.close();
      }
    } catch (error) {
      if (query === undefined || typeof query.readSession !== 'function') throw error;
      const snapshot = await query.readSession(id);
      events = snapshot?.events ?? [];
      inherited = number(snapshot?.inheritedEventCount);
    }
    const lastSeq = events.length === 0 ? 0 : events[events.length - 1].seq;
    return { events, inherited, lastSeq };
  }

  return {
    run,
    get running() {
      return running;
    },
    get state() {
      return { ...state };
    },
  };
}

/**
 * Rows for one Session, ignoring inherited events.
 *
 * @param {string} sessionId
 * @param {readonly object[]} events
 * @param {number} inherited
 */
export function rowsOf(sessionId, events, inherited) {
  const rows = [];
  for (const event of events) {
    if (event?.type !== 'assistant/message') continue;
    if (event.seq < inherited) continue;
    const usage = event.data?.usage;
    const source = event.data?.message?.source;
    if (usage === undefined || source === undefined) continue;
    if (typeof source.provider !== 'string' || typeof source.model !== 'string') continue;
    rows.push({
      id: event.data?.message?.id ?? `${sessionId}:${event.seq}`,
      sessionId,
      seq: event.seq,
      at: event.time,
      provider: source.provider,
      model: source.model,
      input: number(usage.inputTokens),
      output: number(usage.outputTokens),
      cacheRead: number(usage.cacheReadTokens),
      cacheWrite: number(usage.cacheWriteTokens),
      reasoning: number(usage.reasoningTokens),
    });
  }
  return rows;
}

/**
 * Inherited prefix length for one Session.
 *
 * `inheritedEventCount` is authoritative when the persistence layer reports it.
 * Older formats can carry a `session/end-seed` record with `inherited: true`
 * instead, whose seq is the boundary itself, so it doubles as the count.
 *
 * @param {readonly object[]} events
 * @param {number} inherited
 */
export function inheritedBoundary(events, inherited) {
  let boundary = number(inherited);
  for (const event of events) {
    if (event?.type !== 'session/end-seed' || event.data?.inherited !== true) continue;
    if (typeof event.seq === 'number') boundary = Math.max(boundary, event.seq);
  }
  return boundary;
}

/** @param {unknown} value */
function number(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

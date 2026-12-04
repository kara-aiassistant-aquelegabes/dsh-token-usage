/**
 * Durable usage index.
 *
 * One row per billed assistant message, grouped by Session so a rescan of one
 * changed log replaces exactly that Session's rows. The index is a derived
 * cache: the durable session log stays the source of truth, and a missing,
 * corrupt, or outdated index is rebuilt from it.
 *
 * Writes are atomic (temporary file plus rename) and debounced; the live event
 * path only touches memory until the next flush.
 *
 * @module @kara/dsh-token-usage/store
 */
import fs from 'node:fs';
import path from 'node:path';

/** Current index layout. Bump when the row shape or the fold changes. */
export const INDEX_VERSION = 1;

const SAVE_DELAY_MS = 2000;

/**
 * @param {object} options
 * @param {string} options.file absolute index path.
 * @param {object} [options.logger]
 */
export function createStore({ file, logger }) {
  /** @type {{ version: number, scannedAt: number, sessions: Record<string, any>, remoteCache: unknown }} */
  const state = { version: INDEX_VERSION, scannedAt: 0, sessions: {}, remoteCache: null };
  /** Row id to owning Session, for cross-session dedupe. */
  const ids = new Map();
  let timer = null;
  let dirty = false;

  function load() {
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (raw?.version !== INDEX_VERSION || typeof raw.sessions !== 'object' || raw.sessions === null) {
        logger?.warn?.(`index ignored: version ${raw?.version} is not ${INDEX_VERSION}`);
        return false;
      }
      state.scannedAt = Number(raw.scannedAt) || 0;
      state.remoteCache = raw.remoteCache ?? null;
      for (const [sessionId, bucket] of Object.entries(raw.sessions)) {
        const rows = Array.isArray(bucket?.rows) ? bucket.rows.filter(isRow) : [];
        state.sessions[sessionId] = {
          eventCount: number(bucket?.eventCount),
          sizeBytes: number(bucket?.sizeBytes),
          lastSeq: number(bucket?.lastSeq),
          rows,
        };
        for (const row of rows) ids.set(row.id, sessionId);
      }
      return true;
    } catch (error) {
      if (error?.code !== 'ENOENT') logger?.warn?.(`index unreadable, rebuilding: ${error?.message ?? error}`);
      return false;
    }
  }

  /** @param {string} sessionId */
  function bucketOf(sessionId) {
    let bucket = state.sessions[sessionId];
    if (bucket === undefined) {
      bucket = { eventCount: 0, sizeBytes: 0, lastSeq: 0, rows: [] };
      state.sessions[sessionId] = bucket;
    }
    return bucket;
  }

  /**
   * Replace one Session's rows after reading its log.
   *
   * Rows with a seq above the read's last event came from the live feed while
   * the read was in flight; they are kept, so a slow scan cannot drop fresh
   * usage.
   *
   * @param {string} sessionId
   * @param {{ eventCount?: number, sizeBytes?: number }} meta
   * @param {object[]} rows
   * @param {number} readThroughSeq
   */
  function replaceSession(sessionId, meta, rows, readThroughSeq) {
    const previous = state.sessions[sessionId]?.rows ?? [];
    for (const row of previous) {
      if (ids.get(row.id) === sessionId) ids.delete(row.id);
    }
    const keep = previous.filter((row) => row.seq > readThroughSeq);
    const next = [];
    const seen = new Set();
    for (const row of [...rows, ...keep]) {
      if (seen.has(row.id)) continue;
      const owner = ids.get(row.id);
      if (owner !== undefined && owner !== sessionId) continue;
      seen.add(row.id);
      ids.set(row.id, sessionId);
      next.push(row);
    }
    next.sort((left, right) => left.seq - right.seq);
    state.sessions[sessionId] = {
      eventCount: number(meta?.eventCount),
      sizeBytes: number(meta?.sizeBytes),
      lastSeq: next.length === 0 ? 0 : next[next.length - 1].seq,
      rows: next,
    };
    dirty = true;
    scheduleSave();
  }

  /** @param {object} row */
  function upsertLive(row) {
    const owner = ids.get(row.id);
    if (owner !== undefined) return;
    const bucket = bucketOf(row.sessionId);
    const existing = bucket.rows.find((item) => item.id === row.id);
    if (existing !== undefined) return;
    ids.set(row.id, row.sessionId);
    bucket.rows.push(row);
    bucket.lastSeq = Math.max(bucket.lastSeq, row.seq);
    dirty = true;
    scheduleSave();
  }

  /** @param {string} sessionId */
  function sessionOf(sessionId) {
    return state.sessions[sessionId];
  }

  /** Every row of every Session, in no promised order. */
  function allRows() {
    const out = [];
    for (const bucket of Object.values(state.sessions)) out.push(...bucket.rows);
    return out;
  }

  function stats() {
    let messages = 0;
    for (const bucket of Object.values(state.sessions)) messages += bucket.rows.length;
    return { sessions: Object.keys(state.sessions).length, messages };
  }

  function markScanned(at) {
    state.scannedAt = at;
    dirty = true;
    scheduleSave();
  }

  function remoteCache() {
    return state.remoteCache;
  }

  /** @param {unknown} value */
  function setRemoteCache(value) {
    state.remoteCache = value ?? null;
    dirty = true;
    scheduleSave();
  }

  function scheduleSave() {
    if (timer !== null) return;
    timer = setTimeout(() => {
      timer = null;
      saveNow();
    }, SAVE_DELAY_MS);
    timer.unref?.();
  }

  function saveNow() {
    if (!dirty) return;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    const temporary = `${file}.tmp`;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const payload = JSON.stringify({
        version: state.version,
        scannedAt: state.scannedAt,
        remoteCache: state.remoteCache,
        sessions: state.sessions,
      });
      fs.writeFileSync(temporary, payload);
      fs.renameSync(temporary, file);
      dirty = false;
    } catch (error) {
      logger?.warn?.(`index save failed: ${error?.message ?? error}`);
    }
  }

  return {
    load,
    replaceSession,
    upsertLive,
    sessionOf,
    allRows,
    stats,
    markScanned,
    remoteCache,
    setRemoteCache,
    saveNow,
    scheduleSave,
    get scannedAt() {
      return state.scannedAt;
    },
    get file() {
      return file;
    },
  };
}

/** @param {unknown} value */
function number(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** @param {unknown} row */
function isRow(row) {
  return (
    row !== null &&
    typeof row === 'object' &&
    typeof row.id === 'string' &&
    typeof row.at === 'number' &&
    typeof row.seq === 'number' &&
    typeof row.model === 'string'
  );
}

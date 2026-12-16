/**
 * Durable credit history.
 *
 * The provider reports a balance, not a statement: there is no purchase list and
 * no route that returns past cycles. The only way to have a cycle-by-cycle
 * history is to keep the readings this plugin already makes.
 *
 * One entry per account and per provider cycle. A reading that does not change
 * the entry does not touch the disk, so a panel left open all day writes once.
 * The file holds aggregate numbers only: no credential, no identity, no prompt.
 *
 * @module @kara/dsh-token-usage/credits-ledger
 */
import fs from 'node:fs';
import path from 'node:path';

/** Layout of the file. A different number discards the file. */
export const LEDGER_VERSION = 1;

const SAVE_DELAY_MS = 2000;

/**
 * @param {object} options
 * @param {string} options.file absolute path of `credits.json`.
 * @param {number|(() => number)} [options.keep] cycles kept per account.
 * @param {object} [options.logger]
 * @param {number} [options.saveDelayMs] test hook.
 */
export function createCreditsLedger({ file, keep = 24, logger, saveDelayMs = SAVE_DELAY_MS }) {
  /** @type {{ version: number, cycles: any[] }} */
  const state = { version: LEDGER_VERSION, cycles: [] };
  let timer = null;
  let dirty = false;

  function load() {
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (raw?.version !== LEDGER_VERSION || !Array.isArray(raw.cycles)) {
        logger?.warn?.(`credit history ignored: version ${raw?.version} is not ${LEDGER_VERSION}`);
        return false;
      }
      state.cycles = raw.cycles.filter(isEntry);
      return true;
    } catch (error) {
      if (error?.code !== 'ENOENT') logger?.warn?.(`credit history unreadable, starting over: ${error?.message ?? error}`);
      return false;
    }
  }

  /**
   * Record one reading.
   *
   * @param {object} input
   * @param {string} input.accountId
   * @param {{ start?: string|null, end?: string|null, planId?: string|null }} input.period
   * @param {{ monthlyRemaining?: number, purchasedRemaining?: number, freeRemaining?: number, monthlyCap?: number }} input.credits
   * @param {{ monthly?: number, purchased?: number, free?: number }|null} input.spend
   * @param {number} [input.now]
   * @returns {object|null} the entry, or null when there is nothing to record.
   */
  function observe({ accountId, period, credits, spend, now = Date.now() }) {
    if (typeof accountId !== 'string' || accountId.length === 0) return null;
    const start = isoOf(period?.start);
    if (start === null) return null;
    const next = {
      accountId,
      start,
      end: isoOf(period?.end),
      planId: typeof period?.planId === 'string' ? period.planId : null,
      monthlyCap: round(credits?.monthlyCap),
      balances: {
        monthlyRemaining: round(credits?.monthlyRemaining),
        purchasedRemaining: round(credits?.purchasedRemaining),
        freeRemaining: round(credits?.freeRemaining),
      },
      spend: {
        monthly: round(spend?.monthly),
        purchased: round(spend?.purchased),
        free: round(spend?.free),
      },
      observedAt: now,
    };

    const index = state.cycles.findIndex((entry) => entry.accountId === accountId && entry.start === start);
    const previous = index >= 0 ? state.cycles[index] : null;
    if (previous !== null && sameReading(previous, next)) return previous;

    const entry = previous === null ? { firstObservedAt: now, ...next } : { ...previous, ...next };
    if (index >= 0) state.cycles[index] = entry;
    else state.cycles.push(entry);
    prune(accountId);
    dirty = true;
    scheduleSave();
    return entry;
  }

  /**
   * Cycle entries, newest first.
   *
   * @param {string} accountId
   */
  function cyclesOf(accountId) {
    return state.cycles
      .filter((entry) => entry.accountId === accountId)
      .sort((left, right) => Date.parse(right.start) - Date.parse(left.start));
  }

  /** Every entry, for the health route and tests. */
  function all() {
    return [...state.cycles];
  }

  /** @param {string} accountId */
  function prune(accountId) {
    const raw = typeof keep === 'function' ? keep() : keep;
    const limit = Math.max(1, Number(raw) || 24);
    const mine = cyclesOf(accountId);
    if (mine.length <= limit) return;
    const drop = new Set(mine.slice(limit).map((entry) => `${entry.accountId}\0${entry.start}`));
    state.cycles = state.cycles.filter((entry) => !drop.has(`${entry.accountId}\0${entry.start}`));
  }

  function scheduleSave() {
    if (timer !== null) return;
    timer = setTimeout(() => {
      timer = null;
      saveNow();
    }, saveDelayMs);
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
      fs.writeFileSync(temporary, `${JSON.stringify({ version: state.version, cycles: state.cycles }, null, 0)}\n`);
      fs.renameSync(temporary, file);
      dirty = false;
    } catch (error) {
      logger?.warn?.(`credit history not saved: ${error?.message ?? error}`);
    }
  }

  return { load, observe, cyclesOf, all, saveNow };
}

/** @param {object} left @param {object} right */
function sameReading(left, right) {
  return (
    left.end === right.end &&
    left.planId === right.planId &&
    left.monthlyCap === right.monthlyCap &&
    left.balances.monthlyRemaining === right.balances.monthlyRemaining &&
    left.balances.purchasedRemaining === right.balances.purchasedRemaining &&
    left.balances.freeRemaining === right.balances.freeRemaining &&
    left.spend.monthly === right.spend.monthly &&
    left.spend.purchased === right.spend.purchased &&
    left.spend.free === right.spend.free
  );
}

/** @param {unknown} value */
function isEntry(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof value.accountId === 'string' &&
    typeof value.start === 'string' &&
    value.balances !== null &&
    typeof value.balances === 'object' &&
    value.spend !== null &&
    typeof value.spend === 'object'
  );
}

/** @param {unknown} value */
function isoOf(value) {
  if (typeof value !== 'string' || value.length === 0) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

/** @param {unknown} value */
function round(value) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.round(value * 1e6) / 1e6 : 0;
}

/**
 * Calendar buckets and fallback provider windows.
 *
 * The provider's own windows (5 hours, 7 days, billing cycle) are absolute
 * durations and come from its API when available. When that read fails, the
 * 5-hour and weekly windows are rebuilt from the request timestamps: each
 * window opens at the first request after the previous reset, exactly as the
 * provider documents. The monthly fallback uses the last known cycle start, or
 * the configured day of month.
 *
 * Calendar buckets (day, week, month) exist for human reporting and always use
 * the configured time zone.
 *
 * @module @kara/dsh-token-usage/windows
 */
const HOUR = 3_600_000;

/** @param {string} zone */
export function createCalendar(zone) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  /** @param {number} ms */
  function parts(ms) {
    const out = {};
    for (const part of formatter.formatToParts(new Date(ms))) {
      if (part.type !== 'literal') out[part.type] = Number(part.value);
    }
    return out;
  }

  /** @param {number} ms */
  function offset(ms) {
    const local = parts(ms);
    const asUtc = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second);
    return asUtc - ms;
  }

  /**
   * @param {number} year @param {number} month 1-based @param {number} day
   * @param {number} hour @param {number} minute @param {number} second
   */
  function toInstant(year, month, day, hour = 0, minute = 0, second = 0) {
    const guess = Date.UTC(year, month - 1, day, hour, minute, second);
    const first = guess - offset(guess);
    const secondOffset = offset(first);
    return guess - secondOffset;
  }

  /** @param {number} ms @returns {string} YYYY-MM-DD in the zone. */
  function dateKey(ms) {
    const p = parts(ms);
    return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
  }

  /** @param {number} ms @returns {string} YYYY-MM in the zone. */
  function monthKey(ms) {
    const p = parts(ms);
    return `${p.year}-${String(p.month).padStart(2, '0')}`;
  }

  /** @param {number} ms first instant of the local day. */
  function startOfDay(ms) {
    const p = parts(ms);
    return toInstant(p.year, p.month, p.day);
  }

  /** @param {number} ms first instant of the local week (Monday). */
  function startOfWeek(ms) {
    const p = parts(ms);
    const day = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
    const shift = (day + 6) % 7;
    const monday = new Date(Date.UTC(p.year, p.month - 1, p.day - shift));
    return toInstant(monday.getUTCFullYear(), monday.getUTCMonth() + 1, monday.getUTCDate());
  }

  /** @param {number} ms first instant of the local month. */
  function startOfMonth(ms) {
    const p = parts(ms);
    return toInstant(p.year, p.month, 1);
  }

  /** @param {number} ms @param {number} days */
  function addDays(ms, days) {
    const p = parts(ms);
    const next = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
    return toInstant(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
  }

  /** @param {number} ms @param {number} months */
  function addMonths(ms, months) {
    const p = parts(ms);
    const next = new Date(Date.UTC(p.year, p.month - 1 + months, 1));
    return toInstant(next.getUTCFullYear(), next.getUTCMonth() + 1, 1);
  }

  /**
   * Cycle start for a configured day of month, relative to `now`.
   *
   * @param {number} now
   * @param {number} cycleDay 1..28
   */
  function cycleStart(now, cycleDay) {
    const p = parts(now);
    const day = Math.min(Math.max(1, Math.round(cycleDay)), 28);
    const thisMonth = toInstant(p.year, p.month, day);
    if (thisMonth <= now) return thisMonth;
    const previous = new Date(Date.UTC(p.year, p.month - 2, day));
    return toInstant(previous.getUTCFullYear(), previous.getUTCMonth() + 1, previous.getUTCDate());
  }

  /**
   * Cycle end after `start`, one month later on the same configured day.
   *
   * @param {number} start
   * @param {number} cycleDay
   */
  function cycleEnd(start, cycleDay) {
    const p = parts(start);
    const day = Math.min(Math.max(1, Math.round(cycleDay)), 28);
    const next = new Date(Date.UTC(p.year, p.month, day));
    return toInstant(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
  }

  return {
    zone,
    parts,
    dateKey,
    monthKey,
    startOfDay,
    startOfWeek,
    startOfMonth,
    addDays,
    addMonths,
    cycleStart,
    cycleEnd,
  };
}

/**
 * Rebuild one rolling window from request timestamps.
 *
 * @param {{ at: number, usd: number }[]} rows sorted ascending, covering at
 *   least the current window plus one duration.
 * @param {number} now
 * @param {number} durationMs
 * @returns {{ usedUsd: number, startedAt: number|null, resetsAt: number|null, active: boolean }}
 */
export function rollingWindow(rows, now, durationMs) {
  let start = null;
  let end = null;
  let used = 0;
  for (const row of rows) {
    if (start === null || row.at >= end) {
      start = row.at;
      end = start + durationMs;
      used = 0;
    }
    used += row.usd;
  }
  if (start === null) return { usedUsd: 0, startedAt: null, resetsAt: null, active: false };
  const active = now < end;
  return {
    usedUsd: active ? used : 0,
    startedAt: active ? start : null,
    resetsAt: active ? end : null,
    active,
  };
}

/** @param {number} ms */
export function hours(ms) {
  return ms / HOUR;
}

/**
 * Convert the public OpenCode Go model list into the plugin's price profile.
 *
 * OpenCode publishes rates per million tokens, context overrides and peak
 * multipliers. The profile carries the same facts explicitly: one tier per
 * context range and one peak block with UTC weekdays and clock windows.
 *
 * Two things are deliberately not guessed:
 * - a cache-write price with several TTLs cannot be priced from the DSH token
 *   row, which has no TTL, so that model is left unpriced with a reason;
 * - a time condition the profile cannot represent fails the build, naming the
 *   model, rather than silently dropping the multiplier.
 */

export const MODELS_URL = 'https://opencode.ai/inference/go/v1/models';

const DAYS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * @param {object[]} records raw model records from the public API.
 * @param {{ generatedAt?: string, source?: object }} [options]
 */
export function buildProfile(records, options = {}) {
  if (!Array.isArray(records)) throw new Error('opencode pricing: the model list is not an array');
  const models = {};
  const skipped = [];

  for (const record of records) {
    const id = typeof record?.id === 'string' ? record.id : '';
    if (id === '') continue;
    if (record.type !== 'chat') {
      skipped.push({ model: id, reason: 'not-chat' });
      continue;
    }
    const text = record.cost?.text;
    const input = text?.input;
    const output = text?.output;
    const baseInput = rate(input?.price);
    const baseOutput = rate(output?.price);
    if (baseInput === null || baseOutput === null) {
      skipped.push({ model: id, reason: 'missing-price' });
      continue;
    }
    const cache = input?.cache;
    const cacheRead = cache?.read === undefined ? 0 : rate(cache.read);
    if (cacheRead === null) {
      skipped.push({ model: id, reason: 'invalid-price' });
      continue;
    }
    const write = cacheWrite(cache?.write);
    if (write.reason !== undefined) {
      skipped.push({ model: id, reason: write.reason });
      continue;
    }
    const base = { input: baseInput, output: baseOutput, cacheRead, cacheWrite: write.value };
    const tiers = tiersOf(input?.overrides, output?.overrides, base);
    if (tiers.reason !== undefined) {
      skipped.push({ model: id, reason: tiers.reason });
      continue;
    }
    let peak;
    try {
      peak = peakOf(record.cost?.multipliers, base, tiers.list);
    } catch (error) {
      throw new Error(`opencode pricing: ${id}: ${error.message}`);
    }
    models[id] = {
      input: base.input,
      output: base.output,
      cacheRead: base.cacheRead,
      cacheWrite: base.cacheWrite,
      tiers: tiers.list,
      peak,
      multiplier: 1,
    };
  }

  const source = {
    kind: 'api',
    path: MODELS_URL,
    ...options.source,
    models: records.length,
  };
  const profile = {
    version: 1,
    account: 'opencode-go',
    currency: 'USD',
    unit: 1_000_000,
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    source,
    membership: null,
    priceKeys: {},
    skipped,
    models,
  };
  return { profile, skipped };
}

/** @param {unknown} value @returns {number|null} */
function rate(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? round(value) : null;
}

/** @param {unknown} value */
function cacheWrite(value) {
  if (value === undefined || value === null) return { value: null };
  if (typeof value === 'number') {
    const parsed = rate(value);
    return parsed === null ? { reason: 'invalid-price' } : { value: parsed };
  }
  if (typeof value === 'object') return { reason: 'cache-write-ttl' };
  return { reason: 'invalid-price' };
}

/**
 * Context overrides are a single upper bound per input and output side.
 *
 * @param {unknown} input @param {unknown} output @param {object} base
 */
function tiersOf(input, output, base) {
  const left = Array.isArray(input) ? input : [];
  const right = Array.isArray(output) ? output : [];
  if (left.length === 0 && right.length === 0) {
    return { list: [{ maxPromptTokens: null, rates: { ...base } }] };
  }
  if (left.length > 1 || right.length > 1) return { reason: 'context-override-multiple' };
  const leftLimit = threshold(left[0]?.when);
  const rightLimit = threshold(right[0]?.when);
  if (left.length > 0 && leftLimit === null) return { reason: 'context-override-unsupported' };
  if (right.length > 0 && rightLimit === null) return { reason: 'context-override-unsupported' };
  if (left.length > 0 && right.length > 0 && leftLimit !== rightLimit) {
    return { reason: 'context-override-mismatch' };
  }
  const limit = leftLimit ?? rightLimit;
  const longInput = rate(left[0]?.price) ?? base.input;
  const longOutput = rate(right[0]?.price) ?? base.output;
  const longCacheRead = left[0]?.cache?.read === undefined ? base.cacheRead : rate(left[0].cache.read);
  const longWrite = cacheWrite(left[0]?.cache?.write ?? base.cacheWrite);
  if (longInput === null || longOutput === null || longCacheRead === null || longWrite.reason !== undefined) {
    return { reason: 'invalid-override-price' };
  }
  return {
    list: [
      { maxPromptTokens: limit, rates: { ...base } },
      {
        maxPromptTokens: null,
        rates: { input: longInput, output: longOutput, cacheRead: longCacheRead, cacheWrite: longWrite.value },
      },
    ],
  };
}

/** @param {any} when */
function threshold(when) {
  const limit = when?.context?.gt;
  if (typeof limit !== 'number' || !Number.isFinite(limit) || limit <= 0) return null;
  if (Object.keys(when).length !== 1 || Object.keys(when.context).length !== 1) return null;
  return limit;
}

/**
 * @param {unknown} multipliers
 * @param {object} base
 * @param {object[]} tiers
 */
function peakOf(multipliers, base, tiers) {
  if (multipliers === undefined || multipliers === null) return null;
  if (!Array.isArray(multipliers)) throw new Error('multipliers are not a list');
  if (multipliers.length === 0) return null;
  if (multipliers.length !== 1) throw new Error('more than one peak multiplier cannot be represented');
  const multiplier = multipliers[0];
  const factor = multiplier?.factor;
  if (typeof factor !== 'number' || !Number.isFinite(factor) || factor <= 0) throw new Error('invalid peak factor');
  if (tiers.length > 1) throw new Error('peak and context tiers cannot be represented together');
  const when = multiplier?.when;
  if (when === null || typeof when !== 'object') throw new Error('unsupported time condition');
  const allowed = new Set(['utc_days', 'any']);
  if (Object.keys(when).some((key) => !allowed.has(key))) throw new Error('unsupported time condition');
  const rawDays = when.utc_days?.in;
  if (!Array.isArray(rawDays) || rawDays.length === 0) throw new Error('unsupported time condition: weekdays missing');
  const days = rawDays.map((name) => {
    if (typeof name !== 'string' || DAYS[name] === undefined) throw new Error(`unsupported weekday ${name}`);
    return DAYS[name];
  });
  if (!Array.isArray(when.any) || when.any.length === 0) throw new Error('unsupported time condition: windows missing');
  const windows = when.any.map((branch) => {
    const parts = branch?.all;
    if (!Array.isArray(parts) || parts.length !== 2) throw new Error('unsupported time condition: window shape');
    const lower = parts.find((part) => part?.utc_hours?.gte !== undefined)?.utc_hours;
    const upper = parts.find((part) => part?.utc_hours?.lt !== undefined)?.utc_hours;
    if (lower === undefined || upper === undefined) throw new Error('unsupported time condition: window shape');
    if (Object.keys(lower).some((key) => key !== 'gte') || Object.keys(upper).some((key) => key !== 'lt')) {
      throw new Error('unsupported time condition: window shape');
    }
    if (!CLOCK.test(lower.gte) || !CLOCK.test(upper.lt)) throw new Error('unsupported time condition: clock');
    return [lower.gte, upper.lt];
  });
  const rates = {};
  for (const [key, value] of Object.entries(base)) {
    rates[key] = value === null ? null : round(value * factor);
  }
  return { days: [...new Set(days)].sort((a, b) => a - b), windows, rates };
}

/** @param {number} value */
function round(value) {
  return Math.round(value * 1e12) / 1e12;
}

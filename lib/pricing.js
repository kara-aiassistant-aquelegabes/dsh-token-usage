/**
 * Price profiles and the per-message cost estimate.
 *
 * A profile is generated from the provider's published model table and lives
 * next to the bundle (`pricing/<name>.json`). Three facts make pricing more
 * than a multiplication: prompt-size tiers, time-of-day peak rates, and the
 * per-model multiplier of a promotion. All three are explicit in the profile,
 * so the runtime never parses a human-readable table.
 *
 * The estimate is never presented as the provider's own accounting. The panel
 * uses the provider summary for money and this estimate for the per-model and
 * per-day breakdown.
 *
 * @module @kara/dsh-token-usage/pricing
 */
import fs from 'node:fs';

/**
 * @param {URL} dir directory holding `<name>.json` profiles.
 * @param {object[]} accounts configured accounts.
 * @param {object} [logger]
 */
export function createPricer(dir, accounts, logger) {
  const profiles = new Map();
  for (const account of accounts ?? []) {
    const name = account?.pricing;
    if (typeof name !== 'string' || name.length === 0) continue;
    try {
      const raw = JSON.parse(fs.readFileSync(new URL(`${name}.json`, dir), 'utf8'));
      profiles.set(account.id, raw);
    } catch (error) {
      logger?.warn?.(`price profile ${name} unavailable: ${error?.message ?? error}`);
    }
  }

  /**
   * @param {string} accountId
   * @param {object} row
   * @returns {{ usd: number|null, model: string, priced: boolean }}
   */
  function cost(accountId, row) {
    const pair = costPair(accountId, row);
    return { usd: pair.listUsd, model: pair.model, priced: pair.priced };
  }

  /**
   * The list price and the membership price of one row, in one pass.
   *
   * The membership rate is a second published rate set for the same model, not
   * a discount on top of the list price: the MOAT page lists both, and the
   * profile carries both. A model outside the membership list prices the same
   * in both, so a caller can always subtract the two and get a number.
   *
   * @param {string} accountId
   * @param {object} row
   * @returns {{ listUsd: number|null, memberUsd: number|null, model: string, priced: boolean, member: boolean }}
   */
  function costPair(accountId, row) {
    const profile = profiles.get(accountId);
    const model = profile?.models?.[row.model];
    if (model === undefined) return { listUsd: null, memberUsd: null, model: row.model, priced: false, member: false };
    const prompt = row.input + row.cacheRead + row.cacheWrite;
    const multiplier = typeof model.multiplier === 'number' ? model.multiplier : 1;
    const list = usdOf(row, ratesFor(model, prompt, row.at), multiplier);
    const member = usdOf(row, ratesFor(model, prompt, row.at, 'member'), multiplier);
    return {
      listUsd: Number.isFinite(list) ? list : null,
      memberUsd: Number.isFinite(member) ? member : null,
      model: row.model,
      priced: true,
      member: model.memberRates !== undefined && model.memberRates !== null,
    };
  }

  /** @param {string} accountId */
  function profileOf(accountId) {
    return profiles.get(accountId) ?? null;
  }

  /** Every model id the profile can price. */
  function knownModels(accountId) {
    const profile = profiles.get(accountId);
    return new Set(Object.keys(profile?.models ?? {}));
  }

  /** Model ids the profile marked as members of the membership price list. */
  function memberModels(accountId) {
    const profile = profiles.get(accountId);
    return new Set(
      Object.entries(profile?.models ?? {})
        .filter(([, model]) => model?.memberRates !== undefined && model.memberRates !== null)
        .map(([id]) => id),
    );
  }

  /** The membership block of the profile, when it declares one. */
  function membershipOf(accountId) {
    return profiles.get(accountId)?.membership ?? null;
  }

  return { cost, costPair, profileOf, knownModels, memberModels, membershipOf, profiles };
}

/**
 * @param {object} row @param {object} rates @param {number} multiplier
 */
function usdOf(row, rates, multiplier) {
  return (
    ((row.input * rates.input +
      row.cacheRead * rates.cacheRead +
      row.cacheWrite * (rates.cacheWrite ?? 0) +
      row.output * rates.output) /
      1_000_000) *
    multiplier
  );
}

/**
 * Rates for one prompt size at one instant, applying the tier first and the
 * peak window second.
 *
 * With `rateSet` set to `member`, the profile's membership rates replace the
 * list rates before the peak window is applied. The membership list publishes
 * one rate per window band (the DeepSeek row says off-peak), so a peak override
 * on top of a member price would mix two sources; the member rate is used as
 * published and the peak window does not apply to it.
 *
 * @param {object} model profile entry.
 * @param {number} prompt prompt tokens (input plus cache read and write).
 * @param {number} at epoch milliseconds.
 * @param {'list'|'member'} [rateSet]
 */
export function ratesFor(model, prompt, at, rateSet = 'list') {
  const base = {
    input: number(model.input),
    output: number(model.output),
    cacheRead: number(model.cacheRead),
    cacheWrite: number(model.cacheWrite),
  };
  const tier = pickTier(model.tiers, prompt);
  const rates = tier === null ? base : { ...base, ...tier.rates };
  if (rateSet === 'member' && model.memberRates !== undefined && model.memberRates !== null) {
    const member = model.memberRates;
    return {
      ...rates,
      input: number(member.input),
      output: number(member.output),
      cacheRead: number(member.cacheRead),
      cacheWrite: member.cacheWrite === undefined || member.cacheWrite === null ? rates.cacheWrite : number(member.cacheWrite),
    };
  }
  const peak = model.peak;
  if (peak?.rates && isPeak(peak, at)) {
    return {
      ...rates,
      input: number(peak.rates.input),
      output: number(peak.rates.output),
      cacheRead: number(peak.rates.cacheRead),
      cacheWrite: peak.rates.cacheWrite === undefined ? rates.cacheWrite : number(peak.rates.cacheWrite),
    };
  }
  return rates;
}

/** @param {object[]|undefined} tiers @param {number} prompt */
export function pickTier(tiers, prompt) {
  if (!Array.isArray(tiers) || tiers.length === 0) return null;
  for (const tier of tiers) {
    const limit = tier.maxPromptTokens;
    if (limit === null || limit === undefined) return tier;
    if (prompt <= limit) return tier;
  }
  return tiers[tiers.length - 1];
}

/**
 * Whether one instant falls in a peak window.
 *
 * Windows are UTC; `days` uses JavaScript's 0=Sunday..6=Saturday. Endpoints are
 * half-open, so a request at exactly 04:00 is off-peak.
 *
 * @param {{ effective?: string, windows: [string,string][], days?: number[] }} peak
 * @param {number} at
 */
export function isPeak(peak, at) {
  if (typeof peak.effective === 'string') {
    const from = Date.parse(peak.effective);
    if (Number.isFinite(from) && at < from) return false;
  }
  const date = new Date(at);
  const day = date.getUTCDay();
  const days = Array.isArray(peak.days) && peak.days.length > 0 ? peak.days : [0, 1, 2, 3, 4, 5, 6];
  if (!days.includes(day)) return false;
  const minutes = date.getUTCHours() * 60 + date.getUTCMinutes();
  for (const [start, end] of peak.windows ?? []) {
    const from = clockMinutes(start);
    const to = clockMinutes(end);
    if (from === null || to === null) continue;
    if (minutes >= from && minutes < to) return true;
  }
  return false;
}

/** @param {string} clock "HH:MM" */
export function clockMinutes(clock) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(clock ?? ''));
  if (match === null) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** @param {unknown} value */
function number(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

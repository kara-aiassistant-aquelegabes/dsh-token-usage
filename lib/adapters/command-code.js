/**
 * Command Code adapter.
 *
 * The Provider API (the documented chat and models routes) has no usage
 * endpoint. The official CLI reads its own quota from the account host with the
 * same API key, and those routes are what this adapter uses:
 *
 *   GET /alpha/whoami?limits=1
 *   GET /alpha/billing/credits
 *   GET /alpha/billing/subscriptions
 *   GET /alpha/usage/summary?since=<ISO>
 *
 * They are internal to the CLI and can change without notice. The adapter is
 * therefore isolated, never trusted for anything but the numbers it returns,
 * and the panel falls back to the local estimate when a read fails.
 *
 * @module @kara/dsh-token-usage/adapters/command-code
 */
export const id = 'command-code';
export const displayName = 'Command Code';
export const pricing = 'command-code';
export const baseURL = 'https://api.commandcode.ai';

/** Plan ids the CLI knows, mapped to the label the panel shows. */
const PLANS = {
  'individual-go': 'Go',
  'individual-go-v1': 'Go',
  'individual-goat': 'GOAT',
  'individual-pro': 'Pro',
  'individual-pro-v1': 'Pro',
  'individual-max': 'Max',
  'individual-ultra': 'Ultra',
  'teams-pro': 'Teams Pro',
};

/**
 * Monthly credit pool per plan, as the CLI's own plan table declares it.
 *
 * The credits endpoint reports what is left, not the pool size, and the usage
 * summary can lag the credits by a few cents. This table anchors the monthly
 * meter when the config does not declare an explicit cap.
 */
const PLAN_CREDITS = {
  'individual-go': 10,
  'individual-go-v1': 10,
  'individual-goat': 70,
  'individual-pro': 30,
  'individual-pro-v1': 80,
  'individual-max': 150,
  'individual-ultra': 300,
  'teams-pro': 40,
};

export class RemoteError extends Error {
  /** @param {string} code @param {string} message @param {number} [status] */
  constructor(code, message, status) {
    super(message);
    this.name = 'RemoteError';
    this.code = code;
    this.status = status;
  }
}

/**
 * @param {object} options
 * @param {string} options.apiKey
 * @param {string} [options.baseURL]
 * @param {number} [options.timeoutMs]
 * @param {Function} [options.fetchImpl]
 * @param {string} options.since cycle start, ISO.
 * @param {string} options.sinceToday local midnight, ISO.
 */
export async function read({ apiKey, baseURL: host, timeoutMs = 8000, fetchImpl = fetch, since, sinceToday, monthlyCapUsd }) {
  const origin = typeof host === 'string' && host.length > 0 ? host.replace(/\/+$/, '') : baseURL;
  const get = (path, signal) => request(origin, path, apiKey, fetchImpl, timeoutMs, signal);

  const [whoami, credits, subscription] = await Promise.all([
    get('/alpha/whoami?limits=1'),
    get('/alpha/billing/credits'),
    get('/alpha/billing/subscriptions'),
  ]);

  const periodStart = subscription?.data?.currentPeriodStart ?? since;
  // The cycle window is the one place the summary reports credit buckets, so it
  // is always read. The "today" read only helps when the provider honours a
  // custom `since`, which it does not for an arbitrary instant today; the
  // adapter keeps the request because a provider that fixes that will start
  // answering it, and `normalize` refuses to use the result when it cannot.
  const [summary, today] = await Promise.all([
    periodStart === undefined ? Promise.resolve(null) : get(`/alpha/usage/summary?since=${encodeURIComponent(periodStart)}`),
    sinceToday === undefined ? Promise.resolve(null) : get(`/alpha/usage/summary?since=${encodeURIComponent(sinceToday)}`),
  ]);

  return normalize({ whoami, credits, subscription, summary, today }, { monthlyCapUsd, sinceToday, periodStart });
}

/**
 * Shape the account responses into the panel contract.
 *
 * @param {{ whoami: any, credits: any, subscription: any, summary: any, today: any }} raw
 */
export function normalize(raw, options = {}) {
  const subscription = raw.subscription?.data ?? null;
  const planId = typeof subscription?.planId === 'string' ? subscription.planId : '';
  const credits = raw.credits ?? {};
  const pool = credits.credits ?? {};
  const limits = credits.windowLimits ?? {};
  const summary = raw.summary ?? null;
  const today = raw.today ?? null;

  const monthlyRemaining = number(pool.monthlyCredits);
  const purchasedRemaining = number(pool.purchasedCredits);
  const freeRemaining = number(pool.freeCredits);
  const monthlySpent = number(summary?.totalMonthlyCredits ?? summary?.totalCost);
  // The provider reports what is left, not the size of the plan pool. The CLI
  // derives the percentage from the plan's credit table and the remaining
  // balance. A configured cap wins; otherwise use the plan table, and only then
  // fall back to the remaining plus the reported spend.
  const configuredCap = number(options.monthlyCapUsd);
  const planCap = number(PLAN_CREDITS[planId]);
  const monthlyCap = configuredCap > 0 ? configuredCap : planCap > 0 ? planCap : monthlyRemaining + monthlySpent;
  // The summary and the credits balance are read at the same instant but can
  // disagree by the few cents of a request in flight. The meter and the cycle
  // card must agree, so both use the summary; the remaining balance is shown
  // beside it and only anchors the meter when the summary is absent.
  const monthlyUsed = summary !== null ? monthlySpent : Math.max(0, monthlyCap - monthlyRemaining);

  const windows = [];
  const five = limits.fiveHour;
  if (five !== undefined && five !== null) {
    windows.push({
      id: 'fiveHour',
      label: '5 horas',
      usedUsd: number(five.used),
      capUsd: number(five.cap),
      resetsAt: number(five.resetAt) || null,
      exceeded: five.exceeded === true,
      source: 'provider',
    });
  }
  const weekly = limits.weekly;
  if (weekly !== undefined && weekly !== null) {
    windows.push({
      id: 'weekly',
      label: 'Semana',
      usedUsd: number(weekly.used),
      capUsd: number(weekly.cap),
      resetsAt: number(weekly.resetAt) || null,
      exceeded: weekly.exceeded === true,
      source: 'provider',
    });
  }
  if (monthlyCap > 0) {
    windows.push({
      id: 'monthly',
      label: 'Ciclo',
      usedUsd: monthlyUsed,
      capUsd: monthlyCap,
      resetsAt: subscription?.currentPeriodEnd ? Date.parse(subscription.currentPeriodEnd) : null,
      exceeded: false,
      source: 'provider',
    });
  }

  return {
    status: 'ok',
    plan: planId === '' ? null : { id: planId, label: PLANS[planId] ?? planId },
    period: subscription
      ? {
          start: subscription.currentPeriodStart ?? null,
          end: subscription.currentPeriodEnd ?? null,
          status: subscription.status ?? null,
        }
      : null,
    windows,
    credits: {
      monthlyRemaining,
      purchasedRemaining,
      freeRemaining,
      monthlySpent,
      monthlyCap,
    },
    // Purchased credit is a separate pool: it is only touched once the plan
    // credit is gone. The summary is the only place that says how much of the
    // cycle came from it.
    purchased: purchasedOf({ summary, today, purchasedRemaining, freeRemaining, options }),
    cycleTotals: summary === null ? null : cycleTotals(summary),
    today: today === null ? null : totals(today),
    periodTotals: summary === null ? null : totals(summary),
    limitsSource: 'provider',
  };
}

/**
 * Split of a period's spend across the provider's credit buckets.
 *
 * `totalCost` equals the three buckets summed, so a caller can trust the split
 * to add up even when the linear scale the endpoint reports drifts by cents.
 *
 * @param {any} summary
 */
function cycleTotals(summary) {
  return {
    cost: number(summary.totalCost),
    monthly: number(summary.totalMonthlyCredits),
    purchased: number(summary.totalPurchasedCredits),
    free: number(summary.totalFreeCredits),
  };
}

/**
 * How much purchased credit the period consumed.
 *
 * `spentToday` is only reported when the provider actually honoured the
 * custom `since`: it truncates the window to the cycle start instead, and the
 * only way to notice is that the "today" read then carries a cycle-sized
 * monthly bucket. Reporting a fabricated daily figure is worse than reporting
 * none, so the field stays null and the panel says so.
 *
 * @param {{ summary: any, today: any, purchasedRemaining: number, freeRemaining: number, options: any }} input
 */
function purchasedOf({ summary, today, purchasedRemaining, freeRemaining, options }) {
  const cycle = summary === null ? null : number(summary.totalPurchasedCredits);
  if (cycle === null) {
    // Without a cycle summary the balance is the only fact available.
    return { remaining: purchasedRemaining, freeRemaining, spentCycle: null, spentToday: null, source: 'credits' };
  }
  const cycleMonthly = number(summary.totalMonthlyCredits) ?? 0;
  const cycleCost = number(summary.totalCost) ?? 0;
  const todayCost = number(today?.totalCost) ?? 0;
  const honoured =
    today !== null &&
    options.sinceToday !== undefined &&
    options.sinceToday !== options.periodStart &&
    // A window that starts today cannot carry as many requests as the cycle.
    (number(today.totalCount) ?? 0) < (number(summary.totalCount) ?? 0) &&
    // Nor the whole cycle's spend, plan or purchased.
    todayCost < cycleCost &&
    (number(today.totalMonthlyCredits) ?? 0) < cycleMonthly + 0.0001 &&
    (number(today.totalPurchasedCredits) ?? 0) <= cycle + 0.0001;
  const spentToday = honoured ? number(today.totalPurchasedCredits) : null;
  return {
    remaining: purchasedRemaining,
    freeRemaining,
    spentCycle: cycle,
    spentToday,
    source: 'summary',
  };
}

/** @param {any} summary */
function totals(summary) {
  return {
    usd: number(summary.totalCost),
    requests: number(summary.totalCount),
    tokensIn: number(summary.totalTokensIn),
    tokensOut: number(summary.totalTokensOut),
    tokens: number(summary.totalTokens),
  };
}

/**
 * @param {string} origin @param {string} path @param {string} apiKey
 * @param {Function} fetchImpl @param {number} timeoutMs @param {AbortSignal} [outer]
 */
async function request(origin, path, apiKey, fetchImpl, timeoutMs, outer) {
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = outer === undefined ? timeout : AbortSignal.any([outer, timeout]);
  let response;
  try {
    response = await fetchImpl(`${origin}${path}`, {
      method: 'GET',
      headers: { authorization: `Bearer ${apiKey}`, accept: 'application/json' },
      signal,
    });
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new RemoteError('timeout', `timeout after ${timeoutMs}ms`);
    }
    throw new RemoteError('network', `network error: ${error?.message ?? error}`);
  }
  if (response.status === 401 || response.status === 403) {
    throw new RemoteError('unauthorized', `provider refused the credential (${response.status})`, response.status);
  }
  if (response.status === 429) {
    throw new RemoteError('rate-limited', 'provider rate limited the read', 429);
  }
  if (!response.ok) {
    throw new RemoteError('http', `provider answered ${response.status}`, response.status);
  }
  try {
    return await response.json();
  } catch (error) {
    throw new RemoteError('parse', `invalid JSON: ${error?.message ?? error}`, response.status);
  }
}

/** @param {unknown} value */
function number(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

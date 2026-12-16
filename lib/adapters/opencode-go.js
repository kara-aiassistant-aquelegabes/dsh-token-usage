/**
 * OpenCode Go adapter.
 *
 * The plan exposes one documented account route with three percentage meters:
 *
 *   GET /inference/go/v1/usage
 *
 * It reports how much of the rolling (5 hour), weekly and monthly allowance was
 * used, plus each reset time. The same key used for inference authenticates it.
 * The route has no money amounts, credit balances or plan name, so the adapter
 * returns only what the provider actually says.
 *
 * @module @kara/dsh-token-usage/adapters/opencode-go
 */
import { RemoteError } from './errors.js';

export { RemoteError };

export const id = 'opencode-go';
export const displayName = 'OpenCode Go';
export const pricing = 'opencode-go';
export const baseURL = 'https://opencode.ai';
export const providerIds = ['opencode-go'];
export const baseURLPath = '/inference/go';
export const quotaUnit = 'percent';
export const defaultApiKeyEnv = 'OPENCODE_API_KEY';
export const hasCredits = false;

const USER_AGENT = 'dsh-token-usage';

/**
 * Read and normalize the official Go usage meters.
 *
 * @param {object} options
 * @param {string} options.apiKey
 * @param {string} [options.baseURL]
 * @param {number} [options.timeoutMs]
 * @param {Function} [options.fetchImpl]
 * @param {AbortSignal} [options.signal]
 */
export async function read({ apiKey, baseURL: host, timeoutMs = 8000, fetchImpl = fetch, signal }) {
  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal === undefined ? timeout : AbortSignal.any([signal, timeout]);
  let response;
  try {
    response = await fetchImpl(usageURL(host), {
      method: 'GET',
      headers: {
        authorization: `Bearer ${apiKey}`,
        accept: 'application/json',
        'user-agent': USER_AGENT,
      },
      signal: combined,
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
  let raw;
  try {
    raw = await response.json();
  } catch (error) {
    throw new RemoteError('parse', `invalid JSON: ${error?.message ?? error}`, response.status);
  }
  const view = normalize(raw);
  return view;
}

/**
 * @param {string} [host]
 */
function usageURL(host) {
  const base = typeof host === 'string' && host.length > 0 ? host : baseURL;
  try {
    // The documented usage route lives at the origin, whatever path the
    // configured provider route uses for inference.
    return `${new URL(base).origin}/inference/go/v1/usage`;
  } catch {
    return `${base.replace(/\/+$/, '')}/inference/go/v1/usage`;
  }
}

/**
 * Shape the provider response into the panel contract.
 *
 * @param {any} raw
 */
export function normalize(raw) {
  const usage = raw?.usage;
  if (usage === null || typeof usage !== 'object') throw parseError('usage missing');

  const windows = [
    meter(usage.rolling, 'fiveHour', '5 horas', 'rolling'),
    meter(usage.weekly, 'weekly', 'Semana', 'weekly'),
    meter(usage.monthly, 'monthly', 'Ciclo', 'monthly'),
  ];
  const monthly = windows[2];
  const periodEnd = new Date(monthly.resetsAt);
  const periodStart = monthBefore(periodEnd);

  return {
    status: 'ok',
    plan: null,
    period: {
      start: periodStart.toISOString(),
      end: periodEnd.toISOString(),
      status: null,
    },
    windows,
    credits: null,
    purchased: null,
    cycleTotals: null,
    today: null,
    periodTotals: null,
    limitsSource: 'provider',
  };
}

/**
 * @param {any} value @param {string} id @param {string} label @param {string} name
 */
function meter(value, id, label, name) {
  if (value === null || typeof value !== 'object') throw parseError(`${name} window missing`);
  if (typeof value.percent !== 'number' || !Number.isFinite(value.percent) || value.percent < 0) {
    throw parseError(`${name} percent invalid`);
  }
  if (typeof value.status !== 'string' || value.status.length === 0) throw parseError(`${name} status invalid`);
  const resetsAt = Date.parse(value.resetsAt);
  if (!Number.isFinite(resetsAt)) throw parseError(`${name} reset time invalid`);
  return {
    id,
    label,
    unit: 'percent',
    usedPercent: value.percent,
    capPercent: 100,
    resetsAt,
    exceeded: value.status === 'rate-limited',
    status: value.status,
    source: 'provider',
  };
}

/** @param {string} message */
function parseError(message) {
  return new RemoteError('parse', message);
}

/**
 * The monthly cycle starts one month before its reset.
 *
 * The route reports only the reset instant. The API documents the allowance as
 * monthly, so the cycle boundary is the same clock time one calendar month
 * earlier; dates on the 29th to 31st clamp to the last day of a shorter month.
 *
 * @param {Date} end
 */
function monthBefore(end) {
  const start = new Date(end);
  const day = start.getUTCDate();
  start.setUTCDate(1);
  start.setUTCMonth(start.getUTCMonth() - 1);
  const lastDay = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  start.setUTCDate(Math.min(day, lastDay));
  return start;
}

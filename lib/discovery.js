/**
 * Account discovery.
 *
 * The plugin does not own a credential name, a base URL, or a route list.
 * Those facts already live in the DSH provider configuration, so the Host reads
 * them from the live loader and groups every route whose base URL belongs to a
 * known adapter into one account. A deployment that wants a different grouping
 * can still declare `accounts` explicitly; the explicit entry wins and the
 * discovered facts fill only the fields it leaves empty.
 *
 * @module @kara/dsh-token-usage/discovery
 */
import { ADAPTERS } from './adapters/index.js';

/**
 * @param {object} ctx plugin context.
 * @param {object} config validated plugin config.
 * @returns {object[]} effective accounts, possibly empty.
 */
export function discoverAccounts(ctx, config) {
  const manual = Array.isArray(config?.accounts)
    ? config.accounts.filter((account) => account !== null && typeof account === 'object' && typeof account.id === 'string')
    : [];
  const found = discoverFromLoader(ctx);
  if (manual.length === 0) return found;

  return manual.map((account) => {
    const base =
      found.find((item) => item.adapter === account.adapter) ??
      found.find((item) => item.providers.some((provider) => (account.providers ?? []).includes(provider))) ??
      found[0] ??
      null;
    const adapterId = account.adapter || base?.adapter || '';
    const defaults = adapterDefaults(ADAPTERS[adapterId]);
    return {
      ...defaults,
      ...(base ?? {}),
      id: account.id,
      adapter: adapterId,
      displayName: account.displayName || base?.displayName || defaults.displayName || account.id,
      pricing: account.pricing || base?.pricing || defaults.pricing,
      plan: account.plan || '',
      providers: account.providers?.length ? account.providers : (base?.providers ?? []),
      apiKeyEnv: account.apiKeyEnv || base?.apiKeyEnv || defaults.apiKeyEnv,
      baseURL: account.baseURL || base?.baseURL || defaults.baseURL,
      quotaUnit: account.quotaUnit || base?.quotaUnit || defaults.quotaUnit,
      fallbackCaps: { ...defaults.fallbackCaps, ...(base?.fallbackCaps ?? {}), ...(account.fallbackCaps ?? {}) },
    };
  });
}

/**
 * Replace the contents of a live account list with a newer discovery, in place.
 *
 * The Host discovers accounts once at mount, but provider routes can be added
 * to the DSH configuration while the process keeps running. Keeping the same
 * array identity lets every consumer that captured the list (the remote
 * source, the route handler dependencies) see the new routes on its next use
 * without being rebuilt. An empty rediscovery never clears a list that
 * already works, so a transient loader failure keeps the cached accounts.
 *
 * @param {object[]} current live account list, mutated when the discovery changed.
 * @param {object[]} discovered freshly discovered accounts.
 * @returns {boolean} true when the list changed and consumers should rebuild.
 */
export function refreshAccounts(current, discovered) {
  if (!Array.isArray(current)) return false;
  const next = Array.isArray(discovered) ? discovered : [];
  if (next.length === 0 && current.length > 0) return false;
  if (accountsSignature(current) === accountsSignature(next)) return false;
  current.length = 0;
  current.push(...next);
  return true;
}

/** @param {object[]} accounts @returns {string} */
function accountsSignature(accounts) {
  return JSON.stringify(
    accounts.map((account) => [
      account.id ?? '',
      account.adapter ?? '',
      account.pricing ?? '',
      account.plan ?? '',
      account.providers ?? [],
      account.apiKeyEnv ?? '',
      account.baseURL ?? '',
      account.quotaUnit ?? '',
      account.displayName ?? '',
      account.fallbackCaps ?? {},
    ]),
  );
}

/**
 * Read the live provider routes from the Loader and group them by adapter.
 *
 * @param {object} ctx plugin context.
 * @returns {object[]}
 */
export function discoverFromLoader(ctx) {
  const loader = (typeof ctx.get === 'function' ? ctx.get('loader') : undefined) ?? ctx.loader;
  let entries = [];
  try {
    entries = loader?.entries?.() ?? [];
  } catch {
    entries = [];
  }

  const accounts = new Map();
  for (const entry of entries) {
    const providers = entry?.options?.config?.providers;
    if (providers === null || typeof providers !== 'object') continue;
    for (const [routeId, route] of Object.entries(providers)) {
      if (route === null || typeof route !== 'object') continue;
      let url = null;
      if (typeof route.baseURL === 'string') {
        try {
          url = new URL(route.baseURL);
        } catch {
          url = null;
        }
      }
      for (const adapter of Object.values(ADAPTERS)) {
        const expected = new URL(adapter.baseURL);
        const byProviderId = Array.isArray(adapter.providerIds) && adapter.providerIds.includes(routeId);
        const byHost = url !== null && hostMatches(url.hostname, expected.hostname);
        const byPath =
          byHost &&
          (typeof adapter.baseURLPath !== 'string' ||
            adapter.baseURLPath.length === 0 ||
            url.pathname.startsWith(adapter.baseURLPath));
        if (!byProviderId && !byPath) continue;
        const origin = byHost ? url.origin : expected.origin;
        const key = `${adapter.id}\0${origin}`;
        let account = accounts.get(key);
        if (account === undefined) {
          account = {
            id: adapter.id,
            displayName: adapter.displayName ?? adapter.id,
            adapter: adapter.id,
            pricing: adapter.pricing ?? '',
            providers: [],
            apiKeyEnv: '',
            baseURL: origin,
            quotaUnit: adapter.quotaUnit ?? 'usd',
            fallbackCaps: {},
          };
          accounts.set(key, account);
        }
        account.providers.push(routeId);
        if (account.apiKeyEnv === '' && typeof route.apiKeyEnv === 'string' && route.apiKeyEnv.length > 0) {
          account.apiKeyEnv = route.apiKeyEnv;
        }
      }
    }
  }

  return [...accounts.values()].map((account) => ({
    ...account,
    apiKeyEnv: account.apiKeyEnv || ADAPTERS[account.adapter]?.defaultApiKeyEnv || '',
    providers: [...new Set(account.providers)].sort(),
  }));
}

/** @param {object|null|undefined} adapter */
function adapterDefaults(adapter) {
  const origin = adapter === null || adapter === undefined ? '' : new URL(adapter.baseURL).origin;
  return {
    displayName: adapter?.displayName ?? '',
    pricing: adapter?.pricing ?? '',
    baseURL: origin,
    apiKeyEnv: adapter?.defaultApiKeyEnv ?? '',
    quotaUnit: adapter?.quotaUnit ?? 'usd',
    fallbackCaps: {},
  };
}

/** @param {string} host @param {string} expected */
function hostMatches(host, expected) {
  return host === expected || host.endsWith(`.${expected}`);
}

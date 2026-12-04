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
    return {
      ...(base ?? {}),
      ...account,
      providers: account.providers?.length ? account.providers : (base?.providers ?? []),
      apiKeyEnv: account.apiKeyEnv || base?.apiKeyEnv || '',
      baseURL: account.baseURL || base?.baseURL || '',
      fallbackCaps: { ...(base?.fallbackCaps ?? {}), ...(account.fallbackCaps ?? {}) },
    };
  });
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
      if (route === null || typeof route !== 'object' || typeof route.baseURL !== 'string') continue;
      let url;
      try {
        url = new URL(route.baseURL);
      } catch {
        continue;
      }
      for (const adapter of Object.values(ADAPTERS)) {
        if (!hostMatches(url.hostname, new URL(adapter.baseURL).hostname)) continue;
        const key = `${adapter.id}\0${url.origin}`;
        let account = accounts.get(key);
        if (account === undefined) {
          account = {
            id: adapter.id,
            displayName: adapter.displayName ?? adapter.id,
            adapter: adapter.id,
            pricing: adapter.pricing ?? '',
            providers: [],
            apiKeyEnv: '',
            baseURL: url.origin,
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
    providers: [...new Set(account.providers)].sort(),
  }));
}

/** @param {string} host @param {string} expected */
function hostMatches(host, expected) {
  return host === expected || host.endsWith(`.${expected}`);
}

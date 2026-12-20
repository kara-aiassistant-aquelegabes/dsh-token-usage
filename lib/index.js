/**
 * Host half of the token usage bundle.
 *
 * Everything the panel shows is derived from two sources: the durable session
 * log (exact provider-reported tokens for every route) and, when the provider
 * exposes it, that provider's own quota API. The Host keeps a versioned index
 * of usage rows, updates it from live session events, and serves one JSON
 * snapshot to the Client panel.
 *
 * @module @kara/dsh-token-usage
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Config } from './config.js';
import { createStore } from './store.js';
import { createScanner } from './scanner.js';
import { createPricer } from './pricing.js';
import { createRemoteSource } from './remote.js';
import { buildSummary } from './summary.js';
import { createCreditsLedger } from './credits-ledger.js';
import { createRouteHandler } from './route.js';
import { discoverAccounts, refreshAccounts } from './discovery.js';
import { liveConfig, plain } from './live.js';

export { Config };

/** Profile entry id; also the settings namespace and the panel id. */
export const name = 'token-usage';

/** Services without which the plugin cannot serve anything. */
export const inject = ['webServer', 'credentials', 'sessionPersistence'];

/** Package version, read at mount so a re-apply after an edit reports the new one. */
function versionOf() {
  try {
    return JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

/** @param {object} ctx @param {object} applied */
export function apply(ctx, applied) {
  const fallback = plain(applied ?? {});
  const configOf = () => liveConfig(ctx, name, fallback);
  const config = configOf();
  const version = versionOf();
  const logger = ctx.logger?.('token-usage');
  const dataDir = config.dataDir && config.dataDir.length > 0 ? config.dataDir : path.join(dshHome(), 'token-usage');
  const pricingDir = new URL('../pricing/', import.meta.url);

  const discovered = discoverAccounts(ctx, config);
  const accounts =
    discovered.length > 0
      ? discovered
      : [{ id: 'local', displayName: 'Local', providers: [], fallbackCaps: {} }];

  const pricer = createPricer(pricingDir, accounts, logger);

  const store = createStore({ file: path.join(dataDir, 'index.json'), logger });
  store.load();

  // The provider has no statement route, so the cycle history is whatever this
  // plugin has read. Turning it off leaves the live readings untouched.
  const ledger = createCreditsLedger({
    file: path.join(dataDir, 'credits.json'),
    keep: () => Number(configOf().remote?.cyclesKept) || 24,
    logger,
  });
  ledger.load();

  const remote = createRemoteSource({
    accounts,
    config,
    getConfig: configOf,
    store,
    logger,
    resolveKey: (ref) => resolveCredential(ctx, ref),
    onReading: (reading) => {
      if (configOf().remote?.creditsHistory !== false) ledger.observe(reading);
    },
  });

  const query = typeof ctx.get === 'function' ? ctx.get('sessionQuery') : undefined;
  const scanner = createScanner({
    persistence: ctx.sessionPersistence,
    query,
    store,
    logger,
  });

  const deps = {
    store,
    scanner,
    pricer,
    remote,
    ledger,
    ledgerEnabled: () => configOf().remote?.creditsHistory !== false,
    config,
    getConfig: configOf,
    accounts,
    version,
    logger,
    getRemote: (signal) => remote.read(signal),
    credentialStatus: async () => {
      const result = [];
      for (const account of accounts) {
        const ref = account.apiKeyEnv || configOf().remote?.credential || '';
        const value = ref === '' ? undefined : await resolveCredential(ctx, ref);
        result.push({ id: account.id, ref: ref === '' ? null : ref, configured: value !== undefined });
      }
      return result;
    },
    clientPresent: () => {
      try {
        const clientModules = typeof ctx.get === 'function' ? ctx.get('clientModules') : undefined;
        return typeof clientModules?.clientPath === 'function' && clientModules.clientPath('@kara/dsh-token-usage') !== undefined;
      } catch {
        return false;
      }
    },
  };

  // Provider routes can be added after mount (for example through the live
  // settings mutation that updates the LLM provider plugin). Rediscovering on
  // each summary or health request picks them up without a reload: the list
  // is mutated in place so the remote source sees it too, and the pricer is
  // rebuilt only when the discovered accounts actually changed.
  deps.refreshAccounts = () => {
    const discoveredNow = discoverAccounts(ctx, configOf());
    if (refreshAccounts(accounts, discoveredNow)) {
      deps.pricer = createPricer(pricingDir, accounts, logger);
      logger?.info?.(`accounts refreshed: ${accounts.map((account) => account.id).join(', ')}`);
    }
  };

  const handler = createRouteHandler(deps);
  const disposeRoute = ctx.webServer.register({ kind: 'prefix', path: '/token-usage', handler });
  const disposeEvent = ctx.on?.('session/event', (session, event) => {
    if (event?.type !== 'assistant/message' || event.data?.usage === undefined) return;
    const row = rowOf(session.id, event);
    if (row !== undefined) store.upsertLive(row);
  });

  // One background scan per mount. It skips sessions whose log is unchanged
  // (eventCount + sizeBytes) and only re-reads the rest.
  const scan = () => {
    if (scanner.running) return;
    scanner.run().catch((error) => logger?.warn?.(`scan failed: ${error?.message ?? error}`));
  };
  const timer = setTimeout(scan, 25);
  timer.unref?.();

  ctx.effect(() => () => {
    clearTimeout(timer);
    store.saveNow();
    ledger?.saveNow();
  }, 'token-usage: flush index');
  ctx.effect(() => () => disposeRoute?.(), 'token-usage: route');
  if (disposeEvent !== undefined) ctx.effect(() => () => disposeEvent?.(), 'token-usage: live events');

  logger?.info?.(`mounted v${version} (${dataDir})`);
}

/** @param {string} ref @returns {Promise<string|undefined>} */
async function resolveCredential(ctx, ref) {
  try {
    const credentials = typeof ctx.get === 'function' ? ctx.get('credentials') : ctx.credentials;
    const resolved = await credentials?.resolve?.(ref);
    if (typeof resolved?.value === 'string' && resolved.value.length > 0) return resolved.value;
  } catch {
    /* fall through to the environment */
  }
  const value = process.env[ref];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/** @param {string} sessionId @param {object} event @returns {object|undefined} */
export function rowOf(sessionId, event) {
  const usage = event.data?.usage;
  const source = event.data?.message?.source;
  if (usage === undefined || source === undefined) return undefined;
  return {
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
  };
}

/** @param {unknown} value */
function number(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

/** @returns {string} */
function dshHome() {
  const configured = process.env.DSH_HOME;
  if (typeof configured === 'string' && configured.length > 0) return configured;
  return path.join(os.homedir(), '.dsh');
}

export { buildSummary };

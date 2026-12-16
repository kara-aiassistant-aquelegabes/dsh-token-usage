/**
 * Official provider readings, cached and degradable.
 *
 * The panel must open even when the provider host is unreachable, rate limits
 * us, or the credential expired. This module keeps one in-memory snapshot, one
 * persisted last-good snapshot, and a per-account error table. A failed refresh
 * never erases the last good numbers; it marks them stale and reports why.
 *
 * @module @kara/dsh-token-usage/remote
 */
import { ADAPTERS } from './adapters/index.js';
import { createCalendar } from './windows.js';

/**
 * @param {object} options
 * @param {object[]} options.accounts effective accounts (discovered or manual).
 * @param {object} options.config
 * @param {() => object} [options.getConfig] current plain config reader.
 * @param {object} options.store
 * @param {object} [options.logger]
 * @param {(ref: string) => Promise<string|undefined>} options.resolveKey
 * @param {(reading: object) => void} [options.onReading] called with each successful cycle reading.
 */
export function createRemoteSource({ accounts, config, getConfig, store, logger, resolveKey, onReading }) {
  const readConfig = typeof getConfig === 'function' ? getConfig : () => config;
  const persisted = store.remoteCache();
  const cacheMs = Math.max(10, Number(readConfig()?.remote?.cacheSeconds) || 60) * 1000;
  const persistedAge = persisted === null || persisted === undefined ? Infinity : Date.now() - Number(persisted.fetchedAt);
  let memory =
    persisted === null || persisted === undefined
      ? null
      : { ...persisted, status: persistedAge < cacheMs ? 'ok' : 'stale' };
  let pending = null;

  function cached() {
    if (memory === null) return { status: 'empty', fetchedAt: null, accounts: {}, errors: {} };
    return memory;
  }

  /** @param {AbortSignal} [signal] */
  async function read(signal) {
    const settings = readConfig()?.remote ?? {};
    if (settings.enabled === false) {
      return { status: 'disabled', fetchedAt: null, accounts: {}, errors: {} };
    }
    const cacheMs = Math.max(10, Number(settings.cacheSeconds) || 60) * 1000;
    if (memory !== null && Date.now() - Number(memory.fetchedAt) < cacheMs) return memory;
    if (pending !== null) return pending;
    pending = refresh(signal).finally(() => {
      pending = null;
    });
    return pending;
  }

  /** @param {AbortSignal} [signal] */
  async function refresh(signal) {
    const current = readConfig() ?? {};
    const settings = current.remote ?? {};
    const remoteAccounts = (accounts ?? []).filter(
      (account) => typeof account?.adapter === 'string' && account.adapter.length > 0,
    );
    if (remoteAccounts.length === 0) {
      return { status: 'disabled', fetchedAt: null, accounts: {}, errors: {} };
    }

    const calendar = createCalendar(current.timeZone ?? 'America/Sao_Paulo');
    const sinceToday = new Date(calendar.startOfDay(Date.now())).toISOString();
    const next = {};
    const errors = {};
    let ok = 0;

    for (const account of remoteAccounts) {
      const adapter = ADAPTERS[account.adapter];
      if (adapter === undefined) {
        errors[account.id] = `adaptador ${account.adapter} desconhecido`;
        continue;
      }
      const ref = account.apiKeyEnv || settings.credential || '';
      const key = ref === '' ? undefined : await resolveKey(ref);
      if (key === undefined) {
        errors[account.id] = ref === '' ? 'nenhuma credencial configurada para a conta' : `credencial ${ref} ausente`;
        if (memory?.accounts?.[account.id] !== undefined) next[account.id] = memory.accounts[account.id];
        continue;
      }
      try {
        next[account.id] = await adapter.read({
          apiKey: key,
          baseURL: account.baseURL || settings.baseURL,
          timeoutMs: Number(settings.timeoutMs) || 8000,
          sinceToday,
          monthlyCapUsd: account.fallbackCaps?.cycleUsd,
          signal,
        });
        ok += 1;
      } catch (error) {
        errors[account.id] = error?.message ?? String(error);
        logger?.warn?.(`remote ${account.id}: ${errors[account.id]}`);
        if (memory?.accounts?.[account.id] !== undefined) next[account.id] = memory.accounts[account.id];
      }
    }

    const found = Object.keys(next).length;
    const status = ok === remoteAccounts.length ? 'ok' : found > 0 || memory !== null ? 'stale' : 'error';
    const snapshot = {
      status,
      fetchedAt: ok > 0 ? Date.now() : (memory?.fetchedAt ?? null),
      accounts: found > 0 ? next : (memory?.accounts ?? {}),
      errors,
    };
    if (ok > 0) {
      memory = snapshot;
      store.setRemoteCache({ fetchedAt: snapshot.fetchedAt, accounts: snapshot.accounts });
      recordCredits(next);
    } else if (memory === null) {
      memory = snapshot;
    } else {
      memory = { ...memory, status, errors };
    }
    return memory;
  }

  /**
   * Hand every successful reading to the credit history.
   *
   * The ledger decides on its own whether the reading changes anything, so a
   * refresh that returns the same numbers costs no write. A ledger failure must
   * never take the reading down with it.
   *
   * @param {Record<string, object>} accounts
   */
  function recordCredits(accounts) {
    if (typeof onReading !== 'function') return;
    for (const [accountId, view] of Object.entries(accounts)) {
      if (view === null || typeof view !== 'object') continue;
      // Percentage plans have no money balance to keep in the credit history.
      if (view.credits === null || view.credits === undefined) continue;
      try {
        onReading({
          accountId,
          period: { start: view.period?.start ?? null, end: view.period?.end ?? null, planId: view.plan?.id ?? null },
          credits: view.credits ?? {},
          spend: view.cycleTotals ?? null,
        });
      } catch (error) {
        logger?.warn?.(`credit history ${accountId}: ${error?.message ?? error}`);
      }
    }
  }

  return { read, cached };
}

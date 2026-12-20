/**
 * Read-only HTTP surface for the panel.
 *
 * The browser cannot call a generated Remote namespace from a workspace bundle,
 * so the panel reads one same-origin JSON route. The route is deliberately
 * narrow: GET only, aggregated numbers only, no prompt, title, path, e-mail, or
 * user id, and a same-site check that rejects cross-site callers.
 *
 * @module @kara/dsh-token-usage/route
 */
import { buildSummary } from './summary.js';

const ROUTE = '/token-usage';

/**
 * @param {object} deps
 * @param {object} deps.store
 * @param {object} deps.scanner
 * @param {object} deps.pricer
 * @param {object} deps.config
 * @param {() => object} [deps.getConfig] current plain config reader.
 * @param {object[]} deps.accounts
 * @param {(signal?: AbortSignal) => Promise<object>} deps.getRemote
 * @param {() => void} [deps.refreshAccounts] rediscover provider accounts before serving.
 * @param {() => Promise<{ id: string, configured: boolean }[]>} [deps.credentialStatus]
 * @param {object|null} [deps.ledger] credit history.
 * @returns {(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => Promise<void>}
 */
export function createRouteHandler(deps) {
  return async function handler(req, res) {
    let pathname;
    try {
      pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    } catch {
      send(res, 400, { error: { code: 'bad-request', message: 'URL invalida' } });
      return;
    }
    if (pathname !== `${ROUTE}/summary` && pathname !== `${ROUTE}/health`) {
      send(res, 404, { error: { code: 'not-found', message: 'rota desconhecida' } });
      return;
    }
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      send(res, 405, { error: { code: 'method-not-allowed', message: 'use GET' } });
      return;
    }
    if (!trusted(req)) {
      send(res, 403, { error: { code: 'forbidden', message: 'origem nao confiavel' } });
      return;
    }
    try {
      deps.refreshAccounts?.();
    } catch (error) {
      deps.logger?.warn?.(`account refresh failed: ${error?.message ?? error}`);
    }
    if (pathname === `${ROUTE}/health`) {
      const credentials = typeof deps.credentialStatus === 'function' ? await deps.credentialStatus() : [];
      const ledgerEnabled = typeof deps.ledgerEnabled === 'function'
        ? deps.ledgerEnabled()
        : deps.ledger !== null && deps.ledger !== undefined;
      send(res, 200, {
        route: true,
        clientPresent: deps.clientPresent?.() === true,
        version: deps.version,
        accounts: (deps.accounts ?? []).map((account) => ({
          id: account.id,
          displayName: account.displayName ?? account.id,
          adapter: account.adapter ?? null,
          providers: account.providers ?? [],
          baseURL: account.baseURL ?? null,
        })),
        credentials,
        remote: typeof deps.remote?.cached === 'function' ? deps.remote.cached().status : null,
        creditsHistory: {
          enabled: ledgerEnabled,
          cycles: ledgerEnabled && typeof deps.ledger?.all === 'function' ? deps.ledger.all().length : 0,
        },
        scan: deps.scanner.state,
      });
      return;
    }

    try {
      const remote = await deps.getRemote();
      const config = typeof deps.getConfig === 'function' ? deps.getConfig() : deps.config;
      const ledgerEnabled = typeof deps.ledgerEnabled === 'function'
        ? deps.ledgerEnabled()
        : deps.ledger !== null && deps.ledger !== undefined;
      const payload = buildSummary({
        rows: deps.store.allRows(),
        config,
        pricer: deps.pricer,
        remote,
        scan: deps.scanner.state,
        now: Date.now(),
        accounts: deps.accounts,
        credentials: typeof deps.credentialStatus === 'function' ? await deps.credentialStatus() : undefined,
        ledger: ledgerEnabled ? deps.ledger : null,
      });
      send(res, 200, payload);
    } catch (error) {
      deps.logger?.warn?.(`summary failed: ${error?.message ?? error}`);
      send(res, 503, { error: { code: 'summary-unavailable', message: 'nao foi possivel montar o resumo agora' } });
    }
  };
}

/** @param {import('node:http').IncomingMessage} req */
function trusted(req) {
  const site = req.headers['sec-fetch-site'];
  if (typeof site === 'string' && site.toLowerCase() === 'cross-site') return false;
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (typeof origin === 'string' && typeof host === 'string') {
    try {
      if (new URL(origin).host !== host) return false;
    } catch {
      return false;
    }
  }
  return true;
}

/** @param {import('node:http').ServerResponse} res @param {number} status @param {unknown} payload */
function send(res, status, payload) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(body);
}

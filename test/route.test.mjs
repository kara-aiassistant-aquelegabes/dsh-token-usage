import test from 'node:test';
import assert from 'node:assert/strict';
import { createRouteHandler } from '../lib/route.js';

function request(overrides = {}) {
  return {
    url: '/token-usage/summary',
    method: 'GET',
    headers: { host: '127.0.0.1:3079', accept: 'application/json' },
    ...overrides,
  };
}

function response() {
  const headers = {};
  return {
    statusCode: 0,
    headers,
    body: '',
    setHeader(name, value) {
      headers[name.toLowerCase()] = value;
    },
    end(chunk) {
      this.body = String(chunk ?? '');
    },
  };
}

const ACCOUNTS = [
  { id: 'cc', displayName: 'CC', adapter: 'command-code', providers: ['p'], apiKeyEnv: 'CC_KEY', baseURL: 'https://api.commandcode.ai' },
];

function deps(overrides = {}) {
  return {
    store: { allRows: () => [] },
    scanner: { state: { state: 'ready', sessions: 0, done: 0, total: 0, messages: 0, errors: 0, startedAt: 0, finishedAt: 0 } },
    pricer: { cost: () => ({ usd: 0, priced: true, model: 'x' }) },
    config: { timeZone: 'America/Sao_Paulo', accounts: ACCOUNTS },
    accounts: ACCOUNTS,
    credentialStatus: async () => [{ id: 'cc', ref: 'CC_KEY', configured: true }],
    remote: { cached: () => ({ status: 'disabled' }) },
    getRemote: async () => ({ status: 'disabled', fetchedAt: null, accounts: {}, errors: {} }),
    ...overrides,
  };
}

test('GET returns the summary payload as JSON', async () => {
  const res = response();
  await createRouteHandler(deps())(request(), res);
  assert.equal(res.statusCode, 200);
  assert.match(res.headers['content-type'], /application\/json/);
  assert.equal(res.headers['cache-control'], 'no-store');
  const payload = JSON.parse(res.body);
  assert.equal(Array.isArray(payload.accounts), true);
  assert.equal(payload.remote.status, 'disabled');
  assert.equal(JSON.stringify(payload).includes('prompt'), false);
});

test('the health route reports discovered accounts and credential presence', async () => {
  const res = response();
  await createRouteHandler(deps())(request({ url: '/token-usage/health' }), res);
  assert.equal(res.statusCode, 200);
  const payload = JSON.parse(res.body);
  assert.equal(payload.accounts.length, 1);
  assert.equal(payload.accounts[0].displayName, 'CC');
  assert.deepEqual(payload.accounts[0].providers, ['p']);
  assert.equal(payload.accounts[0].baseURL, 'https://api.commandcode.ai');
  assert.deepEqual(payload.credentials, [{ id: 'cc', ref: 'CC_KEY', configured: true }]);
  assert.equal(payload.remote, 'disabled');
  assert.equal(JSON.stringify(payload).includes('secret'), false);
});

test('only GET is accepted', async () => {
  const res = response();
  await createRouteHandler(deps())(request({ method: 'POST' }), res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.allow, 'GET');
});

test('a cross-site caller is refused', async () => {
  const res = response();
  await createRouteHandler(deps())(request({ headers: { host: '127.0.0.1:3079', 'sec-fetch-site': 'cross-site' } }), res);
  assert.equal(res.statusCode, 403);
});

test('an origin that does not match the host is refused', async () => {
  const res = response();
  await createRouteHandler(deps())(request({ headers: { host: '127.0.0.1:3079', origin: 'http://evil.example' } }), res);
  assert.equal(res.statusCode, 403);
});

test('the proxy origin matches the rewritten host', async () => {
  const res = response();
  await createRouteHandler(deps())(request({ headers: { host: '127.0.0.1:3079', origin: 'http://127.0.0.1:3079' } }), res);
  assert.equal(res.statusCode, 200);
});

test('an unknown path is a 404', async () => {
  const res = response();
  await createRouteHandler(deps())(request({ url: '/token-usage/nope' }), res);
  assert.equal(res.statusCode, 404);
});

test('an internal failure is a 503 without a stack', async () => {
  const res = response();
  await createRouteHandler(
    deps({
      getRemote: async () => {
        throw new Error('boom');
      },
    }),
  )(request(), res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.includes('boom'), false);
});

test('health reports the credit history without leaking a balance', async () => {
  const ledger = { all: () => [{ accountId: 'cc', start: '2026-11-17T19:19:16.000Z' }] };
  const res = response();
  await createRouteHandler(deps({ ledger }))(request({ url: '/token-usage/health' }), res);
  const payload = JSON.parse(res.body);
  assert.deepEqual(payload.creditsHistory, { enabled: true, cycles: 1 });
  assert.equal(res.body.includes('monthlyCredits'), false);
});

test('health says the history is off when there is no ledger', async () => {
  const res = response();
  await createRouteHandler(deps({ ledger: null }))(request({ url: '/token-usage/health' }), res);
  assert.deepEqual(JSON.parse(res.body).creditsHistory, { enabled: false, cycles: 0 });
});

test('the summary carries the account metadata the provider picker needs', async () => {
  const res = response();
  await createRouteHandler(deps())(request(), res);
  const payload = JSON.parse(res.body);
  const account = payload.accounts[0];
  assert.equal(account.id, 'cc');
  assert.equal(account.adapter, 'command-code');
  assert.equal(account.credentialConfigured, true);
  assert.equal(account.remoteStatus, 'disabled');
  assert.equal(account.hasUsage, false);
  assert.deepEqual(account.cycles, []);
});

test('the handler refreshes accounts before the health route', async () => {
  const accounts = [{ ...ACCOUNTS[0], providers: ['p'] }];
  let calls = 0;
  const res = response();
  await createRouteHandler(
    deps({
      accounts,
      config: { timeZone: 'America/Sao_Paulo', accounts },
      refreshAccounts: () => {
        calls += 1;
        accounts[0].providers = ['extra', 'p'];
      },
    }),
  )(request({ url: '/token-usage/health' }), res);
  assert.equal(res.statusCode, 200);
  assert.equal(calls, 1);
  assert.deepEqual(JSON.parse(res.body).accounts[0].providers, ['extra', 'p']);
});

test('the handler refreshes accounts before the summary', async () => {
  const accounts = [{ ...ACCOUNTS[0], providers: ['p'] }];
  let calls = 0;
  const res = response();
  await createRouteHandler(
    deps({
      accounts,
      config: { timeZone: 'America/Sao_Paulo', accounts },
      refreshAccounts: () => {
        calls += 1;
      },
    }),
  )(request(), res);
  assert.equal(res.statusCode, 200);
  assert.equal(calls, 1);
  assert.equal(JSON.parse(res.body).accounts[0].id, 'cc');
});

test('a failing account refresh still serves the cached accounts', async () => {
  const warnings = [];
  const res = response();
  await createRouteHandler(
    deps({
      logger: { warn: (message) => warnings.push(message) },
      refreshAccounts: () => {
        throw new Error('loader boom');
      },
    }),
  )(request(), res);
  assert.equal(res.statusCode, 200);
  assert.equal(JSON.parse(res.body).accounts[0].id, 'cc');
  assert.equal(warnings.some((message) => message.includes('account refresh failed')), true);
  assert.equal(res.body.includes('loader boom'), false);
});

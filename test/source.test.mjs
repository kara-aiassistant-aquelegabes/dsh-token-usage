import test from 'node:test';
import assert from 'node:assert/strict';
import { createRemoteSource } from '../lib/remote.js';

const credits = {
  credits: { monthlyCredits: 65.08, purchasedCredits: 0, freeCredits: 0 },
  windowLimits: {
    fiveHour: { used: 4.32, cap: 14, exceeded: false, resetAt: 1 },
    weekly: { used: 4.32, cap: 35, exceeded: false, resetAt: 2 },
  },
};
const subscription = {
  success: true,
  data: { status: 'active', planId: 'individual-goat', currentPeriodStart: '2026-11-17T19:19:16.000Z', currentPeriodEnd: '2026-12-17T19:19:16.000Z' },
};
const summary = { totalCount: 10, totalCost: 4.89, totalMonthlyCredits: 4.89, totalTokensIn: 100, totalTokensOut: 10, totalTokens: 110 };

const config = (overrides = {}) => ({
  timeZone: 'America/Sao_Paulo',
  accounts: [{ id: 'command-code', adapter: 'command-code', providers: ['command-code-goat'] }],
  remote: { enabled: true, credential: 'KEY', baseURL: 'https://fake', timeoutMs: 1000, cacheSeconds: 10, ...overrides },
});

function fakeStore(initial = null) {
  let cache = initial;
  return {
    remoteCache: () => cache,
    setRemoteCache: (value) => {
      cache = value;
    },
    get cache() {
      return cache;
    },
  };
}

function stubFetch() {
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    const path = new URL(url).pathname;
    const body =
      path === '/alpha/whoami'
        ? { success: true, org: null, user: { userName: 'x' } }
        : path === '/alpha/billing/credits'
          ? credits
          : path === '/alpha/billing/subscriptions'
            ? subscription
            : summary;
    return { status: 200, ok: true, async json() { return body; } };
  };
  return calls;
}

test('a successful read is cached and reused inside the cache window', async () => {
  const original = globalThis.fetch;
  const calls = stubFetch();
  try {
    const store = fakeStore();
    const source = createRemoteSource({ accounts: config().accounts, config: config(), store, resolveKey: async () => 'k' });
    const first = await source.read();
    assert.equal(first.status, 'ok');
    assert.equal(first.accounts['command-code'].windows.length, 3);
    const before = calls.length;
    const second = await source.read();
    assert.equal(second, first);
    assert.equal(calls.length, before, 'no extra fetch inside the cache window');
  } finally {
    globalThis.fetch = original;
  }
});

test('a disabled source never fetches', async () => {
  const original = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    throw new Error('should not fetch');
  };
  try {
    const source = createRemoteSource({ accounts: config({ enabled: false }).accounts, config: config({ enabled: false }), store: fakeStore(), resolveKey: async () => 'k' });
    const snapshot = await source.read();
    assert.equal(snapshot.status, 'disabled');
    assert.equal(called, false);
  } finally {
    globalThis.fetch = original;
  }
});

test('a missing credential reports an error without calling the network', async () => {
  const original = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    throw new Error('should not fetch');
  };
  try {
    const source = createRemoteSource({ accounts: config().accounts, config: config(), store: fakeStore(), resolveKey: async () => undefined });
    const snapshot = await source.read();
    assert.equal(snapshot.status, 'error');
    assert.equal(called, false);
  } finally {
    globalThis.fetch = original;
  }
});

test('a failed refresh keeps the last good snapshot and marks it stale', async () => {
  const good = {
    fetchedAt: Date.now() - 60_000,
    accounts: { 'command-code': { status: 'ok', windows: [{ id: 'fiveHour', usedUsd: 1, capUsd: 14 }], period: null } },
  };
  const original = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('offline');
  };
  try {
    const store = fakeStore(good);
    const source = createRemoteSource({ accounts: config().accounts, config: config(), store, resolveKey: async () => 'k' });
    const snapshot = await source.read();
    assert.equal(snapshot.status, 'stale');
    assert.equal(snapshot.accounts['command-code'].windows[0].usedUsd, 1);
    assert.ok(snapshot.errors['command-code']);
  } finally {
    globalThis.fetch = original;
  }
});

test('a successful reading reaches the credit history once per account', async () => {
  const original = globalThis.fetch;
  stubFetch();
  const seen = [];
  try {
    const source = createRemoteSource({
      accounts: config().accounts,
      config: config(),
      store: fakeStore(),
      resolveKey: async () => 'k',
      onReading: (reading) => seen.push(reading),
    });
    await source.read();
    assert.equal(seen.length, 1);
    assert.equal(seen[0].accountId, 'command-code');
    assert.equal(seen[0].period.start, '2026-11-17T19:19:16.000Z');
    assert.equal(seen[0].spend.monthly, 4.89);
    assert.equal(seen[0].credits.monthlyRemaining, 65.08);
  } finally {
    globalThis.fetch = original;
  }
});

test('a failing history hook never takes the reading down', async () => {
  const original = globalThis.fetch;
  stubFetch();
  try {
    const source = createRemoteSource({
      accounts: config().accounts,
      config: config(),
      store: fakeStore(),
      resolveKey: async () => 'k',
      onReading: () => {
        throw new Error('disk full');
      },
    });
    const snapshot = await source.read();
    assert.equal(snapshot.status, 'ok');
  } finally {
    globalThis.fetch = original;
  }
});

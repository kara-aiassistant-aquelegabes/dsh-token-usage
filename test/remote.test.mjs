import test from 'node:test';
import assert from 'node:assert/strict';
import { read, normalize, RemoteError } from '../lib/adapters/command-code.js';

const credits = {
  credits: { monthlyCredits: 65.08, purchasedCredits: 0, freeCredits: 0, belowThreshold: false },
  windowLimits: {
    limited: true,
    fiveHour: { used: 4.321505135, cap: 14, exceeded: false, resetAt: 1795797590362 },
    weekly: { used: 4.321505135, cap: 35, exceeded: false, resetAt: 1796384390362 },
  },
};

const subscription = {
  success: true,
  data: {
    status: 'active',
    planId: 'individual-goat',
    currentPeriodStart: '2026-11-17T19:19:16.000Z',
    currentPeriodEnd: '2026-12-17T19:19:16.000Z',
  },
};

const summary = {
  totalCount: 2266,
  totalCost: 4.891,
  totalTokensIn: 216_460_265,
  totalTokensOut: 702_744,
  totalTokens: 217_163_009,
  totalMonthlyCredits: 4.891,
  totalPurchasedCredits: 0,
};

const today = { totalCount: 2137, totalCost: 4.3216, totalTokensIn: 194_420_691, totalTokensOut: 651_509 };

const whoami = { success: true, user: { name: 'Someone', email: 'someone@example.com', userName: 'someone' }, org: null };

test('normalize turns account responses into the panel contract', () => {
  const view = normalize({ whoami, credits, subscription, summary, today });
  assert.equal(view.status, 'ok');
  assert.deepEqual(view.plan, { id: 'individual-goat', label: 'GOAT' });
  assert.equal(view.period.start, '2026-11-17T19:19:16.000Z');
  assert.equal(view.windows.length, 3);
  assert.equal(view.windows[0].usedUsd, 4.321505135);
  assert.equal(view.windows[0].capUsd, 14);
  assert.equal(view.windows[2].capUsd, 70, 'the GOAT plan table anchors the pool');
  assert.equal(view.credits.monthlyRemaining, 65.08);
  assert.equal(view.today.usd, 4.3216);
  assert.equal(view.periodTotals.requests, 2266);
  assert.equal(JSON.stringify(view).includes('someone@example.com'), false, 'no PII');
});

test('the configured plan pool anchors the monthly meter', () => {
  const view = normalize({ whoami, credits, subscription, summary, today }, { monthlyCapUsd: 70 });
  assert.equal(view.windows[2].capUsd, 70);
  assert.equal(view.windows[2].usedUsd, 4.891);
  assert.equal(view.credits.monthlySpent, 4.891);
});

test('read calls the four account routes with the bearer key', async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, authorization: options.headers.authorization });
    const path = new URL(url).pathname;
    const body =
      path === '/alpha/whoami'
        ? whoami
        : path === '/alpha/billing/credits'
          ? credits
          : path === '/alpha/billing/subscriptions'
            ? subscription
            : new URL(url).searchParams.get('since') === '2026-11-27T03:00:00.000Z'
              ? today
              : summary;
    return { status: 200, ok: true, async json() { return body; } };
  };

  const view = await read({
    apiKey: 'secret-key',
    baseURL: 'https://api.commandcode.ai',
    fetchImpl,
    sinceToday: '2026-11-27T03:00:00.000Z',
  });
  assert.equal(view.windows.length, 3);
  assert.equal(calls.length, 5, 'whoami, credits, subscription, cycle summary, today summary');
  assert.ok(calls.every((call) => call.authorization === 'Bearer secret-key'));
  assert.ok(calls.some((call) => call.url.includes('since=2026-11-17T19%3A19%3A16.000Z')));
});

test('a 401 becomes an explicit unauthorized error', async () => {
  const fetchImpl = async () => ({ status: 401, ok: false, async json() { return {}; } });
  await assert.rejects(
    () => read({ apiKey: 'x', fetchImpl, sinceToday: '2026-11-27T03:00:00.000Z' }),
    (error) => error instanceof RemoteError && error.code === 'unauthorized',
  );
});

test('a timeout becomes an explicit timeout error', async () => {
  const fetchImpl = async (url, options) => {
    await new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'TimeoutError' })));
    });
  };
  // `AbortSignal.timeout` holds an unref'd timer, so on a runner with nothing
  // else pending the loop empties before the deadline and the test is cancelled
  // instead of awaited. This interval keeps the loop alive until the abort
  // arrives.
  const keepAlive = setInterval(() => {}, 1000);
  try {
    await assert.rejects(
      () => read({ apiKey: 'x', fetchImpl, timeoutMs: 20, sinceToday: '2026-11-27T03:00:00.000Z' }),
      (error) => error instanceof RemoteError && error.code === 'timeout',
    );
  } finally {
    clearInterval(keepAlive);
  }
});

const purchasedCredits = {
  credits: { monthlyCredits: 18.7015620923, purchasedCredits: 8.3902802348, freeCredits: 0 },
  windowLimits: {
    limited: true,
    exceeded: 'weekly',
    fiveHour: { used: 0, cap: 14, exceeded: false, resetAt: 0 },
    weekly: { used: 35.0024920409, cap: 35, exceeded: true, resetAt: 1796993175023 },
  },
};

/** The live cycle summary: cost splits into monthly and purchased. */
const cycleSummary = {
  totalCount: 14104,
  totalCost: 52.937,
  totalTokensIn: 2_823_682_086,
  totalTokensOut: 5_396_146,
  totalTokens: 2_829_078_232,
  totalMonthlyCredits: 51.319,
  totalPurchasedCredits: 1.617,
  totalFreeCredits: 0,
};

/** The same endpoint read with a custom `since`: the provider ignored it. */
const ignoredSinceSummary = { ...cycleSummary };

test('the cycle totals expose the monthly, purchased and free split', () => {
  const view = normalize({ whoami, credits: purchasedCredits, subscription, summary: cycleSummary, today: null }, {
    periodStart: '2026-11-17T19:19:16.000Z',
    sinceToday: '2026-12-09T03:00:00.000Z',
  });
  assert.deepEqual(view.cycleTotals, { cost: 52.937, monthly: 51.319, purchased: 1.617, free: 0 });
  assert.equal(view.purchased.remaining, 8.3902802348);
  assert.equal(view.purchased.spentCycle, 1.617);
  assert.equal(view.purchased.source, 'summary');
});

test('a today window the provider ignored is not reported as a daily figure', () => {
  const view = normalize(
    { whoami, credits: purchasedCredits, subscription, summary: cycleSummary, today: ignoredSinceSummary },
    { periodStart: '2026-11-17T19:19:16.000Z', sinceToday: '2026-12-09T03:00:00.000Z' },
  );
  assert.equal(view.purchased.spentToday, null, 'the same cycle numbers are not today');
});

test('a today window the provider honoured is reported', () => {
  const realToday = { totalCost: 0.857, totalMonthlyCredits: 0, totalPurchasedCredits: 0.857, totalFreeCredits: 0 };
  const view = normalize(
    { whoami, credits: purchasedCredits, subscription, summary: cycleSummary, today: realToday },
    { periodStart: '2026-11-17T19:19:16.000Z', sinceToday: '2026-12-09T03:00:00.000Z' },
  );
  assert.equal(view.purchased.spentToday, 0.857);
});

test('without a cycle summary the balance is the only purchased fact', () => {
  const view = normalize({ whoami, credits: purchasedCredits, subscription, summary: null, today: null });
  assert.equal(view.purchased.remaining, 8.3902802348);
  assert.equal(view.purchased.spentCycle, null);
  assert.equal(view.purchased.source, 'credits');
  assert.equal(view.cycleTotals, null);
});

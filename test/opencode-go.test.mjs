import test from 'node:test';
import assert from 'node:assert/strict';
import { read, normalize, RemoteError } from '../lib/adapters/opencode-go.js';

const usage = {
  usage: {
    rolling: { status: 'ok', percent: 30, resetsAt: '2026-12-16T03:51:55.769Z' },
    weekly: { status: 'rate-limited', percent: 100, resetsAt: '2026-12-21T00:00:00.000Z' },
    monthly: { status: 'ok', percent: 50, resetsAt: '2027-01-15T22:32:22.000Z' },
  },
};

test('normalize turns the three percentage meters into the panel contract', () => {
  const view = normalize(usage);
  assert.equal(view.status, 'ok');
  assert.equal(view.plan, null);
  assert.equal(view.credits, null);
  assert.equal(view.cycleTotals, null);
  assert.equal(view.purchased, null);
  assert.equal(view.today, null);
  assert.equal(view.periodTotals, null);
  assert.equal(view.period.start, '2026-12-15T22:32:22.000Z');
  assert.equal(view.period.end, '2027-01-15T22:32:22.000Z');
  assert.deepEqual(view.windows.map((window) => window.id), ['fiveHour', 'weekly', 'monthly']);
  assert.deepEqual(view.windows[0], {
    id: 'fiveHour',
    label: '5 horas',
    unit: 'percent',
    usedPercent: 30,
    capPercent: 100,
    resetsAt: Date.parse('2026-12-16T03:51:55.769Z'),
    exceeded: false,
    status: 'ok',
    source: 'provider',
  });
  assert.equal(view.windows[1].usedPercent, 100);
  assert.equal(view.windows[1].exceeded, true);
  assert.equal(view.windows[1].status, 'rate-limited');
  assert.equal(view.windows[2].usedPercent, 50);
  assert.equal(view.windows[2].capPercent, 100);
});

test('a response without all three meters is refused instead of showing a partial quota', () => {
  for (const broken of [
    {},
    { usage: { rolling: usage.usage.rolling, weekly: usage.usage.weekly } },
    { usage: { ...usage.usage, weekly: undefined } },
    { usage: { ...usage.usage, monthly: { ...usage.usage.monthly, percent: '50' } } },
    { usage: { ...usage.usage, rolling: { ...usage.usage.rolling, resetsAt: 'not-a-date' } } },
  ]) {
    assert.throws(
      () => normalize(broken),
      (error) => error instanceof RemoteError && error.code === 'parse',
      JSON.stringify(broken),
    );
  }
});

test('normalize keeps a value above 100 while the meter itself caps at 100', () => {
  const view = normalize({
    usage: { ...usage.usage, rolling: { status: 'rate-limited', percent: 125, resetsAt: '2026-12-16T03:51:55.769Z' } },
  });
  assert.equal(view.windows[0].usedPercent, 125);
  assert.equal(view.windows[0].exceeded, true);
});

test('read calls the documented route with the key and the plugin user agent', async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return { status: 200, ok: true, async json() { return usage; } };
  };
  const view = await read({ apiKey: 'secret-key', fetchImpl });
  assert.equal(view.windows.length, 3);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://opencode.ai/inference/go/v1/usage');
  assert.equal(calls[0].options.headers.authorization, 'Bearer secret-key');
  assert.equal(calls[0].options.headers.accept, 'application/json');
  assert.equal(calls[0].options.headers['user-agent'], 'dsh-token-usage');
  assert.equal(calls[0].options.method, 'GET');
});

test('read accepts an explicit base URL at the API root', async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    return { status: 200, ok: true, async json() { return usage; } };
  };
  await read({ apiKey: 'x', baseURL: 'https://opencode.ai/inference/go/v1', fetchImpl });
  assert.equal(calls[0], 'https://opencode.ai/inference/go/v1/usage');
});

test('read builds the usage URL from the origin when baseURL carries another provider path', async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    return { status: 200, ok: true, async json() { return usage; } };
  };
  for (const baseURL of [
    'https://opencode.ai/inference/go/openai/v1',
    'https://opencode.ai/inference/go/anthropic',
    'https://opencode.ai/inference/go/google/v1beta',
    'https://opencode.ai/inference/go/v1?proxy=1#fragment',
  ]) {
    await read({ apiKey: 'x', baseURL, fetchImpl });
  }
  assert.deepEqual(calls, Array(4).fill('https://opencode.ai/inference/go/v1/usage'));
});

test('provider failures become explicit errors without the key', async () => {
  const key = 'secret-key-that-must-not-leak';
  for (const [status, code] of [
    [401, 'unauthorized'],
    [403, 'unauthorized'],
    [429, 'rate-limited'],
    [500, 'http'],
  ]) {
    const fetchImpl = async () => ({ status, ok: false, async json() { return {}; } });
    await assert.rejects(
      () => read({ apiKey: key, fetchImpl }),
      (error) => error instanceof RemoteError && error.code === code && error.status === status && !error.message.includes(key),
    );
  }
});

test('a timeout becomes an explicit timeout error', async () => {
  const fetchImpl = async (url, options) => {
    await new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'TimeoutError' })));
    });
  };
  // `AbortSignal.timeout` holds an unref'd timer, which lets Node 22 cancel the
  // test before the deadline when nothing else keeps the loop alive.
  const keepAlive = setInterval(() => {}, 1000);
  try {
    await assert.rejects(
      () => read({ apiKey: 'x', fetchImpl, timeoutMs: 20 }),
      (error) => error instanceof RemoteError && error.code === 'timeout',
    );
  } finally {
    clearInterval(keepAlive);
  }
});

test('invalid JSON becomes a parse error', async () => {
  const fetchImpl = async () => ({ status: 200, ok: true, async json() { throw new Error('bad json'); } });
  await assert.rejects(
    () => read({ apiKey: 'x', fetchImpl }),
    (error) => error instanceof RemoteError && error.code === 'parse',
  );
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSummary } from '../lib/summary.js';
import { createPricer } from '../lib/pricing.js';

const PROFILE_DIR = new URL('../pricing/', import.meta.url);
const NOW = Date.UTC(2026, 10, 27, 16, 0); // 13:00 in Sao Paulo
const DAY = 24 * 3_600_000;

const config = {
  timeZone: 'America/Sao_Paulo',
  accounts: [
    {
      id: 'command-code',
      displayName: 'Command Code',
      pricing: 'command-code',
      plan: 'individual-goat',
      providers: ['command-code-goat', 'command-code-goat-claude'],
      fallbackCaps: { fiveHourUsd: 14, weeklyUsd: 35, cycleUsd: 70, cycleDay: 17 },
    },
  ],
};

const pricer = createPricer(PROFILE_DIR, config.accounts);

const row = (id, at, model = 'deepseek/deepseek-v4.1-flash', overrides = {}) => ({
  id,
  sessionId: 's1',
  seq: Number(id.replace(/\D/g, '')) || 1,
  at,
  provider: 'command-code-goat',
  model,
  input: 1_000_000,
  output: 100_000,
  cacheRead: 0,
  cacheWrite: 0,
  reasoning: 0,
  ...overrides,
});

const remote = {
  status: 'ok',
  fetchedAt: NOW - 5_000,
  accounts: {
    'command-code': {
      status: 'ok',
      plan: { id: 'individual-goat', label: 'GOAT' },
      period: { start: '2026-11-17T03:00:00.000Z', end: '2026-12-17T03:00:00.000Z' },
      windows: [
        { id: 'fiveHour', label: '5 horas', usedUsd: 4.32, capUsd: 14, resetsAt: NOW + 3_600_000, exceeded: false, source: 'provider' },
        { id: 'weekly', label: 'Semana', usedUsd: 4.32, capUsd: 35, resetsAt: NOW + 6 * DAY, exceeded: false, source: 'provider' },
        { id: 'monthly', label: 'Ciclo', usedUsd: 4.89, capUsd: 69.97, resetsAt: Date.parse('2026-12-17T03:00:00.000Z'), exceeded: false, source: 'provider' },
      ],
      credits: { monthlyRemaining: 65.08, purchasedRemaining: 0, freeRemaining: 0, monthlySpent: 4.89, monthlyCap: 69.97 },
      today: { usd: 4.3216, requests: 2137, tokensIn: 194_420_691, tokensOut: 651_509, tokens: 195_072_200 },
      periodTotals: { usd: 4.891, requests: 2266, tokensIn: 216_460_265, tokensOut: 702_744, tokens: 217_163_009 },
    },
  },
  errors: {},
};

const scan = { state: 'ready', sessions: 1, done: 1, total: 1, messages: 4, errors: 0, startedAt: NOW - 1000, finishedAt: NOW - 500 };

test('the provider wins for money while tokens come from local rows', () => {
  const rows = [row('m1', NOW - 3_600_000), row('m2', NOW - 7_200_000)];
  const summary = buildSummary({ rows, config, pricer, remote, scan, now: NOW });
  const account = summary.accounts[0];

  assert.equal(account.periods.today.usd, 4.3216);
  assert.equal(account.periods.today.usdSource, 'provider');
  assert.equal(account.periods.cycle.usd, 4.891);
  assert.equal(account.periods.today.requests, 2);
  assert.equal(account.periods.today.tokens.input, 2_000_000);
  assert.equal(account.periods.today.tokens.output, 200_000);
  assert.ok(account.periods.today.localUsd > 0);
  assert.equal(summary.reconciliation.providerUsd, 4.3216);
});

test('official windows replace the rebuilt ones', () => {
  const summary = buildSummary({ rows: [row('m1', NOW - 3_600_000)], config, pricer, remote, scan, now: NOW });
  const windows = summary.accounts[0].windows;
  assert.deepEqual(windows.map((window) => window.id), ['fiveHour', 'weekly', 'monthly']);
  assert.equal(windows[0].source, 'provider');
  assert.equal(windows[0].capUsd, 14);
  assert.equal(windows[2].usedUsd, 4.89);
});

test('without a provider reading, windows fall back to the local chain and configured caps', () => {
  const offline = { status: 'error', fetchedAt: null, accounts: {}, errors: { 'command-code': 'timeout' } };
  const rows = [row('m1', NOW - 3_600_000), row('m2', NOW - 2 * 3_600_000)];
  const summary = buildSummary({ rows, config, pricer, remote: offline, scan, now: NOW });
  const windows = summary.accounts[0].windows;
  assert.equal(windows[0].source, 'estimate');
  assert.equal(windows[0].capUsd, 14);
  assert.ok(windows[0].usedUsd > 0);
  assert.equal(windows[2].capUsd, 70);
  assert.equal(summary.notes.length > 0, true);
});

test('the day series has thirty local days ending today', () => {
  const rows = [row('m1', NOW - 3_600_000), row('m2', NOW - 10 * DAY)];
  const summary = buildSummary({ rows, config, pricer, remote: { status: 'disabled', accounts: {}, errors: {} }, scan, now: NOW });
  const days = summary.accounts[0].days;
  assert.equal(days.length, 30);
  assert.equal(days[days.length - 1].date, '2026-11-27');
  assert.equal(days[days.length - 1].requests, 1);
  assert.equal(days[days.length - 11].requests, 1);
});

test('each day carries its own model breakdown', () => {
  const rows = [
    row('m1', NOW - 3_600_000, 'deepseek/deepseek-v4.1-flash'),
    row('m2', NOW - 3_400_000, 'deepseek/deepseek-v4-pro'),
    row('m3', NOW - 3_200_000, 'deepseek/deepseek-v4.1-flash'),
  ];
  const summary = buildSummary({ rows, config, pricer, remote: { status: 'disabled', accounts: {}, errors: {} }, scan, now: NOW });
  const today = summary.accounts[0].days[summary.accounts[0].days.length - 1];
  assert.equal(today.requests, 3);
  assert.equal(today.models.length, 2);
  const flash = today.models.find((model) => model.model === 'deepseek/deepseek-v4.1-flash');
  assert.equal(flash.requests, 2);
  assert.ok(flash.usd > 0);
  // O dia e o periodo que o contem precisam concordar sobre o mesmo modelo.
  const cycle = summary.accounts[0].modelsByPeriod.cycle.find((model) => model.model === 'deepseek/deepseek-v4.1-flash');
  assert.equal(cycle.requests, flash.requests);
  assert.equal(cycle.tokens.total, flash.tokens.total);
});

test('a day without usage still reports an empty model list', () => {
  const summary = buildSummary({ rows: [], config, pricer, remote: { status: 'disabled', accounts: {}, errors: {} }, scan, now: NOW });
  const days = summary.accounts[0].days;
  assert.deepEqual(days[0].models, []);
  assert.equal(days[0].requests, 0);
});

test('models are grouped, sorted by cost, and unpriced models are flagged', () => {
  const rows = [
    row('m1', NOW - 3_600_000, 'deepseek/deepseek-v4.1-flash'),
    row('m2', NOW - 3_600_000, 'gpt-5.6-luna'),
    row('m3', NOW - 3_600_000, 'unknown/model'),
  ];
  const summary = buildSummary({ rows, config, pricer, remote: { status: 'disabled', accounts: {}, errors: {} }, scan, now: NOW });
  const models = summary.accounts[0].modelsByPeriod.cycle;
  assert.equal(models[0].model, 'gpt-5.6-luna');
  const unknown = models.find((model) => model.model === 'unknown/model');
  assert.equal(unknown.usd, null);
  assert.deepEqual(summary.unpricedModels, ['unknown/model']);
  const unpricedNote = summary.notes.find((note) => note.code === 'noteUnpriced');
  assert.ok(unpricedNote, 'a nota de modelo sem preco e emitida');
  assert.equal(unpricedNote.params.models, 'unknown/model');
  assert.ok(summary.notes.some((note) => note.code === 'noteRemoteDisabled'));
});

test('an unmapped provider is grouped into the first account', () => {
  const rows = [row('m1', NOW - 3_600_000, 'deepseek/deepseek-v4.1-flash', { provider: 'some-other-route' })];
  const summary = buildSummary({ rows, config, pricer, remote: { status: 'disabled', accounts: {}, errors: {} }, scan, now: NOW });
  assert.equal(summary.accounts[0].requests, 1);
  assert.deepEqual(summary.accounts[0].providers, ['some-other-route']);
});

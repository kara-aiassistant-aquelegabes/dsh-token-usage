import test from 'node:test';
import assert from 'node:assert/strict';
import { createPricer, ratesFor, pickTier, isPeak } from '../lib/pricing.js';

const PROFILE_DIR = new URL('../pricing/', import.meta.url);
const accounts = [{ id: 'cc', pricing: 'command-code' }];
const pricer = createPricer(PROFILE_DIR, accounts);

/** Monday 2026-11-23 02:00 UTC, inside the peak window. */
const PEAK = Date.UTC(2026, 10, 23, 2, 0, 0);
/** Monday 2026-11-23 11:00 UTC, off-peak. */
const OFF_PEAK = Date.UTC(2026, 10, 23, 11, 0, 0);

const row = (overrides = {}) => ({
  id: 'm1',
  at: OFF_PEAK,
  provider: 'command-code-goat',
  model: 'deepseek/deepseek-v4.1-flash',
  input: 1_000_000,
  output: 1_000_000,
  cacheRead: 1_000_000,
  cacheWrite: 0,
  reasoning: 0,
  ...overrides,
});

test('off-peak cost uses the published rates per million tokens', () => {
  const estimate = pricer.cost('cc', row());
  assert.equal(estimate.priced, true);
  assert.ok(Math.abs(estimate.usd - (0.15 + 0.6 + 0.003)) < 1e-9);
});

test('peak window doubles the rates for the same tokens', () => {
  const off = pricer.cost('cc', row({ at: OFF_PEAK })).usd;
  const peak = pricer.cost('cc', row({ at: PEAK })).usd;
  assert.ok(Math.abs(peak - (0.3 + 1.2 + 0.006)) < 1e-9);
  assert.ok(peak > off * 1.9);
});

test('the OpenCode Go profile prices its chat models and peak window', () => {
  const goPricer = createPricer(PROFILE_DIR, [{ id: 'go', pricing: 'opencode-go' }]);
  const goRow = (overrides = {}) =>
    row({ provider: 'opencode-go', model: 'deepseek-v4.1-flash', ...overrides });
  const off = goPricer.cost('go', goRow({ at: OFF_PEAK })).usd;
  const peak = goPricer.cost('go', goRow({ at: PEAK })).usd;
  assert.ok(Math.abs(off - (0.15 + 0.6 + 0.003)) < 1e-9);
  assert.ok(Math.abs(peak - (0.3 + 1.2 + 0.006)) < 1e-9);
  const long = goPricer.cost('go', goRow({ model: 'claude-haiku-5-5', input: 300_000, output: 0, cacheRead: 0 })).usd;
  assert.ok(Math.abs(long - 0.15) < 1e-9, 'the long-context tier of the Go profile is applied');
});

test('an OpenCode model left out because of cache-write TTLs stays unpriced', () => {
  const goPricer = createPricer(PROFILE_DIR, [{ id: 'go', pricing: 'opencode-go' }]);
  const estimate = goPricer.cost('go', row({ provider: 'opencode-go', model: 'gpt-5.6-luna' }));
  assert.equal(estimate.priced, false);
});

test('window end is exclusive and weekends are off-peak', () => {
  const peak = { windows: [['01:00', '04:00']], days: [1, 2, 3, 4, 5] };
  assert.equal(isPeak(peak, Date.UTC(2026, 10, 23, 1, 0)), true);
  assert.equal(isPeak(peak, Date.UTC(2026, 10, 23, 4, 0)), false);
  assert.equal(isPeak(peak, Date.UTC(2026, 10, 28, 2, 0)), false, 'Saturday is off-peak');
});

test('tier boundary is inclusive on the standard side', () => {
  const model = {
    input: 0.2,
    output: 1.2,
    cacheRead: 0.02,
    cacheWrite: 0.25,
    tiers: [
      { maxPromptTokens: 272_000, rates: { input: 0.2, output: 1.2, cacheRead: 0.02, cacheWrite: 0.25 } },
      { maxPromptTokens: null, rates: { input: 0.4, output: 1.8, cacheRead: 0.04, cacheWrite: 0.5 } },
    ],
  };
  assert.equal(pickTier(model.tiers, 272_000).maxPromptTokens, 272_000);
  assert.equal(pickTier(model.tiers, 272_001).maxPromptTokens, null);
  const standard = ratesFor(model, 100_000, OFF_PEAK);
  const long = ratesFor(model, 300_000, OFF_PEAK);
  assert.equal(standard.input, 0.2);
  assert.equal(long.input, 0.4);
});

test('long-context tier applies to gpt-5.6-luna above 272K', () => {
  const small = pricer.cost('cc', row({ model: 'gpt-5.6-luna', input: 270_000, output: 0, cacheRead: 0 }));
  const large = pricer.cost('cc', row({ model: 'gpt-5.6-luna', input: 300_000, output: 0, cacheRead: 0 }));
  assert.ok(Math.abs(small.usd - 0.054) < 1e-9);
  assert.ok(Math.abs(large.usd - 0.12) < 1e-9);
});

test('cache write is priced when the model declares it', () => {
  const estimate = pricer.cost('cc', row({ model: 'claude-sonnet-5-5', input: 0, output: 0, cacheRead: 0, cacheWrite: 1_000_000 }));
  assert.ok(Math.abs(estimate.usd - 2.5) < 1e-9);
});

test('unknown model prices nothing but keeps the row', () => {
  const estimate = pricer.cost('cc', row({ model: 'unknown/model' }));
  assert.equal(estimate.priced, false);
  assert.equal(estimate.usd, null);
});

test('the shipped profile covers every model seen in the logs', () => {
  const models = [
    'deepseek/deepseek-v4.1-flash',
    'deepseek/deepseek-v4.1-flash-fast',
    'minimax/minimax-m3.1-flash',
    'gpt-5.6-luna',
    'claude-sonnet-5-5',
    'claude-haiku-5-5',
  ];
  const known = pricer.knownModels('cc');
  for (const model of models) assert.ok(known.has(model), `${model} missing from the profile`);
});

test('the membership list reaches the pricer for the models that publish it', () => {
  const members = pricer.memberModels('cc');
  assert.ok(members.has('deepseek/deepseek-v4.1-flash'));
  assert.ok(!members.has('gpt-5.6-luna'), 'a model outside the list is not a member');
  assert.equal(pricer.membershipOf('cc').label, 'MOAT');
});

test('a membership price is the published rate, not a discount on the list', () => {
  const pair = pricer.costPair('cc', row());
  assert.equal(pair.member, true);
  // DeepSeek V4.1 Flash off-peak: list 0.15 / 0.6 / 0.003, member 0.06 / 0.24 / 0.0012.
  assert.ok(Math.abs(pair.listUsd - (0.15 + 0.6 + 0.003)) < 1e-9);
  assert.ok(Math.abs(pair.memberUsd - (0.06 + 0.24 + 0.0012)) < 1e-9);
  assert.ok(pair.memberUsd < pair.listUsd);
});

test('a member price does not take the peak override on top', () => {
  const pair = pricer.costPair('cc', row({ at: PEAK }));
  assert.ok(Math.abs(pair.memberUsd - (0.06 + 0.24 + 0.0012)) < 1e-9, 'the member rate is used as published');
  assert.ok(pair.listUsd > pair.memberUsd * 3, 'the list price still pays for the peak window');
});

test('a model outside the list costs the same in both columns', () => {
  const pair = pricer.costPair('cc', row({ model: 'gpt-5.6-luna' }));
  assert.equal(pair.member, false);
  assert.equal(pair.memberUsd, pair.listUsd);
});

test('an unknown model has no pair and no member flag', () => {
  const pair = pricer.costPair('cc', row({ model: 'unknown/model' }));
  assert.equal(pair.priced, false);
  assert.equal(pair.listUsd, null);
  assert.equal(pair.memberUsd, null);
  assert.equal(pair.member, false);
});

test('cost still reports the list price, so existing callers do not move', () => {
  const estimate = pricer.cost('cc', row());
  const pair = pricer.costPair('cc', row());
  assert.equal(estimate.usd, pair.listUsd);
  assert.deepEqual(Object.keys(estimate).sort(), ['model', 'priced', 'usd']);
});

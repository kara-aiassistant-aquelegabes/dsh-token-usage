import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProfile } from '../scripts/lib/opencode-pricing.mjs';

const deepseek = {
  id: 'deepseek-v4.1-flash',
  type: 'chat',
  cost: {
    text: {
      input: { price: 0.15, cache: { read: 0.003 } },
      output: { price: 0.6 },
    },
    multipliers: [
      {
        when: {
          utc_days: { in: ['mon', 'tue', 'wed', 'thu', 'fri'] },
          any: [
            { all: [{ utc_hours: { gte: '01:00' } }, { utc_hours: { lt: '04:00' } }] },
            { all: [{ utc_hours: { gte: '06:00' } }, { utc_hours: { lt: '10:00' } }] },
          ],
        },
        factor: 2,
      },
    ],
  },
};

const claude = {
  id: 'claude-haiku-5-5',
  type: 'chat',
  cost: {
    text: {
      input: {
        price: 0.1,
        cache: { read: 0.01, write: 0.125 },
        overrides: [
          { when: { context: { gt: 100000 } }, price: 0.5, cache: { read: 0.05, write: 0.625 } },
        ],
      },
      output: {
        price: 0.5,
        overrides: [{ when: { context: { gt: 100000 } }, price: 2.5 }],
      },
    },
  },
};

const gptWithTtl = {
  id: 'gpt-5.6-luna',
  type: 'chat',
  cost: {
    text: {
      input: { price: 0.2, cache: { read: 0.02, write: { '30m': 0.25, '12h': 0.5 } } },
      output: { price: 1.2 },
    },
  },
};

const embedding = {
  id: 'text-embedding-3-small',
  type: 'embedding',
  cost: { text: { input: { price: 0.02 }, output: { price: 0 } } },
};

test('a chat model with a peak multiplier becomes base rates plus the doubled peak window', () => {
  const { profile } = buildProfile([deepseek], { generatedAt: '2026-12-15T00:00:00.000Z' });
  const model = profile.models['deepseek-v4.1-flash'];
  assert.equal(model.input, 0.15);
  assert.equal(model.output, 0.6);
  assert.equal(model.cacheRead, 0.003);
  assert.equal(model.cacheWrite, null);
  assert.deepEqual(model.tiers, [
    {
      maxPromptTokens: null,
      rates: { input: 0.15, output: 0.6, cacheRead: 0.003, cacheWrite: null },
    },
  ]);
  assert.deepEqual(model.peak, {
    days: [1, 2, 3, 4, 5],
    windows: [['01:00', '04:00'], ['06:00', '10:00']],
    rates: { input: 0.3, output: 1.2, cacheRead: 0.006, cacheWrite: null },
  });
});

test('a context override becomes a long-prompt tier with its own rates', () => {
  const { profile } = buildProfile([claude], { generatedAt: '2026-12-15T00:00:00.000Z' });
  const model = profile.models['claude-haiku-5-5'];
  assert.deepEqual(model.tiers, [
    {
      maxPromptTokens: 100000,
      rates: { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
    },
    {
      maxPromptTokens: null,
      rates: { input: 0.5, output: 2.5, cacheRead: 0.05, cacheWrite: 0.625 },
    },
  ]);
  assert.equal(model.peak, null);
});

test('models with cache-write TTLs or non-chat types are left unpriced with a reason', () => {
  const { profile, skipped } = buildProfile([deepseek, gptWithTtl, embedding], {
    generatedAt: '2026-12-15T00:00:00.000Z',
  });
  assert.equal(profile.models['gpt-5.6-luna'], undefined);
  assert.equal(profile.models['text-embedding-3-small'], undefined);
  assert.deepEqual(
    skipped.map((item) => [item.model, item.reason]),
    [
      ['gpt-5.6-luna', 'cache-write-ttl'],
      ['text-embedding-3-small', 'not-chat'],
    ],
  );
  assert.deepEqual(profile.skipped, skipped);
});

test('an unknown time condition fails the build and names the model', () => {
  const odd = {
    ...deepseek,
    id: 'odd-time-model',
    cost: {
      ...deepseek.cost,
      multipliers: [{ when: { utc_months: { in: ['jan'] } }, factor: 2 }],
    },
  };
  assert.throws(
    () => buildProfile([odd], { generatedAt: '2026-12-15T00:00:00.000Z' }),
    /odd-time-model/,
  );
});

test('the profile declares the account, currency, unit and source', () => {
  const { profile } = buildProfile([deepseek], {
    generatedAt: '2026-12-15T00:00:00.000Z',
    source: { kind: 'api', path: 'https://opencode.ai/inference/go/v1/models', models: 1 },
  });
  assert.equal(profile.version, 1);
  assert.equal(profile.account, 'opencode-go');
  assert.equal(profile.currency, 'USD');
  assert.equal(profile.unit, 1_000_000);
  assert.equal(profile.membership, null);
  assert.equal(profile.generatedAt, '2026-12-15T00:00:00.000Z');
  assert.equal(profile.source.kind, 'api');
  assert.equal(profile.source.models, 1);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { liveConfig, plain, resetLiveConfig } from '../lib/live.js';

test('plain resolves volatile references recursively', () => {
  const volatile = (value) => ({ get: () => value });
  assert.equal(plain(volatile(5)), 5);
  assert.deepEqual(
    plain({ timeZone: volatile('UTC'), remote: { enabled: volatile(false), nested: [volatile('x')] } }),
    { timeZone: 'UTC', remote: { enabled: false, nested: ['x'] } },
  );
});

test('liveConfig merges projected settings over the apply-time config and unwraps references', () => {
  resetLiveConfig();
  const fallback = {
    timeZone: 'America/Sao_Paulo',
    refreshSeconds: 60,
    remote: { enabled: true, timeoutMs: 8000, credential: 'KEEP', cacheSeconds: 60 },
    panels: { windows: true, periods: true, purchased: true, moat: true, reconciliation: true, daily: true, models: true, cycles: true },
  };
  const ctx = {
    get(name) {
      if (name !== 'settings') return undefined;
      return {
        describe: () => [
          {
            ns: 'token-usage',
            value: { timeZone: 'UTC', remote: { enabled: false, cacheSeconds: 120 }, panels: { daily: false } },
          },
        ],
      };
    },
  };
  const live = liveConfig(ctx, 'token-usage', fallback);
  assert.deepEqual(live, {
    timeZone: 'UTC',
    refreshSeconds: 60,
    remote: { enabled: false, timeoutMs: 8000, credential: 'KEEP', cacheSeconds: 120 },
    panels: { windows: true, periods: true, purchased: true, moat: true, reconciliation: true, daily: false, models: true, cycles: true },
  });
  resetLiveConfig();
});

test('liveConfig falls back to the apply-time config when settings are unavailable', () => {
  resetLiveConfig();
  const fallback = { timeZone: 'UTC', remote: { enabled: true } };
  const live = liveConfig({ get: () => undefined }, 'token-usage', fallback);
  assert.deepEqual(live, fallback);
  resetLiveConfig();
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { discoverAccounts, discoverFromLoader } from '../lib/discovery.js';

const loader = {
  entries: () => [
    {
      options: {
        name: '@deepseek-ai/dsh-llm-pi-ai',
        config: {
          providers: {
            'command-code-goat': {
              baseURL: 'https://api.commandcode.ai/provider/v1',
              apiKeyEnv: 'COMMAND_CODE_GOAT_API_KEY',
            },
            'command-code-goat-claude': {
              baseURL: 'https://api.commandcode.ai/provider',
              apiKeyEnv: 'COMMAND_CODE_GOAT_API_KEY',
            },
            openai: { baseURL: 'https://api.openai.com/v1', apiKeyEnv: 'OPENAI_API_KEY' },
          },
        },
      },
    },
  ],
};

const ctx = { get: (name) => (name === 'loader' ? loader : undefined) };

test('discovery groups the Command Code routes into one account', () => {
  const accounts = discoverFromLoader(ctx);
  assert.equal(accounts.length, 1);
  const account = accounts[0];
  assert.equal(account.id, 'command-code');
  assert.equal(account.adapter, 'command-code');
  assert.equal(account.pricing, 'command-code');
  assert.equal(account.apiKeyEnv, 'COMMAND_CODE_GOAT_API_KEY');
  assert.equal(account.baseURL, 'https://api.commandcode.ai');
  assert.deepEqual(account.providers, ['command-code-goat', 'command-code-goat-claude']);
});

test('a route on another host is ignored', () => {
  const accounts = discoverFromLoader(ctx);
  assert.equal(accounts.some((account) => account.providers.includes('openai')), false);
});

test('the explicit account wins and discovery fills only what it leaves empty', () => {
  const accounts = discoverAccounts(ctx, {
    accounts: [{ id: 'my-account', providers: ['command-code-goat'], fallbackCaps: { cycleUsd: 70 } }],
  });
  assert.equal(accounts.length, 1);
  const account = accounts[0];
  assert.equal(account.id, 'my-account');
  assert.equal(account.adapter, 'command-code');
  assert.equal(account.pricing, 'command-code');
  assert.equal(account.apiKeyEnv, 'COMMAND_CODE_GOAT_API_KEY');
  assert.equal(account.baseURL, 'https://api.commandcode.ai');
  assert.deepEqual(account.providers, ['command-code-goat']);
  assert.equal(account.fallbackCaps.cycleUsd, 70);
});

test('no loader means no discovered account', () => {
  assert.deepEqual(discoverFromLoader({}), []);
  assert.deepEqual(discoverAccounts({}, { accounts: [] }), []);
});

test('a loader that throws is treated as absent', () => {
  const broken = { get: () => ({ entries: () => { throw new Error('boom'); } }) };
  assert.deepEqual(discoverFromLoader(broken), []);
});

test('the context loader property works without get', () => {
  assert.equal(discoverFromLoader({ loader }).length, 1);
});

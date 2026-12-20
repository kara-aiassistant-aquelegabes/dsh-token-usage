import test from 'node:test';
import assert from 'node:assert/strict';
import { discoverAccounts, discoverFromLoader, refreshAccounts } from '../lib/discovery.js';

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
  assert.equal(account.quotaUnit, 'usd');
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

const twoProviders = {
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
            'opencode-go': { apiKeyEnv: 'OPENCODE_GO_API_KEY' },
          },
        },
      },
    },
  ],
};

test('the OpenCode route is discovered by provider id even without a base URL', () => {
  const ctx = { get: () => twoProviders };
  const accounts = discoverFromLoader(ctx);
  assert.equal(accounts.length, 2);
  const opencode = accounts.find((account) => account.adapter === 'opencode-go');
  assert.ok(opencode, 'the OpenCode account was discovered');
  assert.equal(opencode.id, 'opencode-go');
  assert.equal(opencode.displayName, 'OpenCode Go');
  assert.equal(opencode.pricing, 'opencode-go');
  assert.equal(opencode.quotaUnit, 'percent');
  assert.equal(opencode.apiKeyEnv, 'OPENCODE_GO_API_KEY');
  assert.equal(opencode.baseURL, 'https://opencode.ai');
  assert.deepEqual(opencode.providers, ['opencode-go']);
});

test('an OpenCode route with a host base URL is recognized and uses the official origin', () => {
  const ctx = {
    get: () => ({
      entries: () => [
        {
          options: {
            config: {
              providers: {
                'my-go-route': {
                  baseURL: 'https://opencode.ai/inference/go/openai/v1',
                  apiKeyEnv: 'MY_KEY',
                },
              },
            },
          },
        },
      ],
    }),
  };
  const [account] = discoverFromLoader(ctx);
  assert.equal(account.adapter, 'opencode-go');
  assert.equal(account.apiKeyEnv, 'MY_KEY');
  assert.equal(account.baseURL, 'https://opencode.ai');
  assert.deepEqual(account.providers, ['my-go-route']);
});

test('a plain OpenCode route is not mistaken for the Go plan', () => {
  const ctx = {
    get: () => ({
      entries: () => [
        {
          options: {
            config: {
              providers: {
                opencode: { baseURL: 'https://opencode.ai/zen/v1', apiKeyEnv: 'OPENCODE_API_KEY' },
              },
            },
          },
        },
      ],
    }),
  };
  assert.deepEqual(discoverFromLoader(ctx), []);
});

test('the OpenCode route uses the provider credential default when the route names none', () => {
  const ctx = {
    get: () => ({
      entries: () => [{ options: { config: { providers: { 'opencode-go': {} } } } }],
    }),
  };
  const [account] = discoverFromLoader(ctx);
  assert.equal(account.apiKeyEnv, 'OPENCODE_API_KEY');
});

test('a manually declared adapter account receives the adapter defaults', () => {
  const accounts = discoverAccounts({}, {
    accounts: [{ id: 'my-opencode', adapter: 'opencode-go', providers: ['opencode-go'] }],
  });
  const [account] = accounts;
  assert.equal(account.displayName, 'OpenCode Go');
  assert.equal(account.pricing, 'opencode-go');
  assert.equal(account.quotaUnit, 'percent');
  assert.equal(account.baseURL, 'https://opencode.ai');
  assert.equal(account.apiKeyEnv, 'OPENCODE_API_KEY');
  assert.deepEqual(account.providers, ['opencode-go']);
  assert.deepEqual(account.fallbackCaps, {});
});

test('a manual account overrides only the fields it really sets', () => {
  const accounts = discoverAccounts(
    { get: () => twoProviders },
    {
      accounts: [
        {
          id: 'opencode-custom',
          adapter: 'opencode-go',
          displayName: '',
          pricing: '',
          apiKeyEnv: '',
          baseURL: '',
          providers: ['opencode-go'],
          plan: 'go',
        },
      ],
    },
  );
  const [account] = accounts;
  assert.equal(account.id, 'opencode-custom');
  assert.equal(account.displayName, 'OpenCode Go');
  assert.equal(account.pricing, 'opencode-go');
  assert.equal(account.apiKeyEnv, 'OPENCODE_GO_API_KEY');
  assert.equal(account.plan, 'go');
  assert.equal(account.quotaUnit, 'percent');
});

test('refreshAccounts keeps the same list when the discovery did not change', () => {
  const current = discoverFromLoader(ctx);
  const first = current[0];
  const changed = refreshAccounts(current, discoverFromLoader(ctx));
  assert.equal(changed, false);
  assert.equal(current.length, 1);
  assert.equal(current[0], first);
  assert.deepEqual(current[0].providers, ['command-code-goat', 'command-code-goat-claude']);
});

test('refreshAccounts picks up a route added after the first discovery, in place', () => {
  let providers = {
    'opencode-go': { apiKeyEnv: 'OPENCODE_GO_API_KEY' },
  };
  const liveCtx = {
    get: () => ({ entries: () => [{ options: { config: { providers } } }] }),
  };
  const current = discoverFromLoader(liveCtx);
  assert.deepEqual(current[0].providers, ['opencode-go']);

  providers = {
    ...providers,
    'muse-ember': {
      baseURL: 'https://opencode.ai/inference/go/openai/v1',
      apiKeyEnv: 'OPENCODE_GO_API_KEY',
    },
  };
  const changed = refreshAccounts(current, discoverFromLoader(liveCtx));
  assert.equal(changed, true);
  assert.equal(current.length, 1);
  assert.equal(current[0].id, 'opencode-go');
  assert.deepEqual(current[0].providers, ['muse-ember', 'opencode-go']);
});

test('refreshAccounts never clears a working list on an empty rediscovery', () => {
  const current = discoverFromLoader(ctx);
  assert.equal(refreshAccounts(current, []), false);
  assert.equal(current.length, 1);
  assert.deepEqual(current[0].providers, ['command-code-goat', 'command-code-goat-claude']);
});

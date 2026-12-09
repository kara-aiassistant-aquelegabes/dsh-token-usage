# Token Usage for DSH

Panel for DeepSeek Harness (DSH) that shows token usage and spend for a Command
Code plan: the 5-hour window, the weekly window, the billing cycle, a 30-day
series and a per-model breakdown.

It has two data sources:

- the durable DSH session log, which records the provider-reported token usage of
  every model call, for every route;
- the provider account API that the official Command Code CLI uses, which
  reports the real quota, reset times and credited spend.

The panel uses the provider numbers for money and quota, and the local log for
the per-day and per-model breakdown. When the provider API is unreachable, the
last good reading stays visible and the breakdown keeps working.

## Requirements

- DSH 0.2.x with the `web` profile.
- A Command Code provider configured in DSH, with one or more routes whose base
  URL points at `api.commandcode.ai`.
- Node 20 or newer (DSH already ships it).
- `pnpm` for the bundle installer (DSH's plugin manager uses it).

## Install

Clone the repository somewhere persistent, then install the directory as a DSH
bundle. With the DSH agent:

```
plugin_manager install_bundle target=/absolute/path/to/dsh-token-usage
```

The plugin manager links the directory into the active profile, adds the bundle
to the profile and applies the row. Reload the DSH page; a new sidebar icon
named "Usage" (or "Consumo") appears and opens the panel.

Host-side code edits need the row to be disabled and enabled again, or a DSH
restart. Client edits need a page reload.

## Configuration

Nothing is required. On mount the Host reads the live DSH provider configuration
and groups every route whose base URL belongs to a known adapter into one
account. The credential name comes from that route's `apiKeyEnv`, so the plugin
never owns a key name, a route list or a provider URL.

The row below the bundle can stay empty:

```yaml
- id: token-usage
  name: '@kara/dsh-token-usage'
  config:
    timeZone: America/Sao_Paulo
```

Optional fields:

```yaml
- id: token-usage
  name: '@kara/dsh-token-usage'
  config:
    timeZone: America/Sao_Paulo
    dataDir: ''              # empty: $DSH_HOME/token-usage
    refreshSeconds: 60
    remote:
      enabled: true
      timeoutMs: 8000
      cacheSeconds: 60
      # credential: ''      # empty: use each route's apiKeyEnv
      # baseURL: ''         # empty: use the route's origin
    accounts: []             # empty: discover from the provider configuration
```

To override discovery, declare an account. Only the fields you set are used; the
rest still come from discovery:

```yaml
    accounts:
      - id: command-code
        displayName: Command Code
        adapter: command-code
        pricing: command-code
        providers: [command-code-goat, command-code-goat-claude]
        apiKeyEnv: COMMAND_CODE_GOAT_API_KEY
        baseURL: https://api.commandcode.ai
        fallbackCaps:
          fiveHourUsd: 14
          weeklyUsd: 35
          cycleUsd: 70
          cycleDay: 17
```

`fallbackCaps` is only for the case where the remote API never answered and the
last good snapshot is gone. With a snapshot, the panel uses the provider caps.

## Picking a day

Every bar in the 30-day chart is a button. Picking one switches the page to that
day: a card below the chart shows its cost, how much of the series it is, which
day it is out of 30, its requests and tokens, and the model that cost the most
there. The table below the card lists only the models used on that day.

Picking the same bar again, or the card's clear button, returns to the period
tabs. Keyboard users reach every bar with Tab and open it with Enter or Space.

The day breakdown comes in the same payload as the rest of the summary
(`accounts[0].days[].models`), so opening a day costs no extra request. A day and
the period that contains it are computed in the same pass and always agree.

## Language

The header has a language selector with Português (BR) and English. The panel
starts in the Harness locale (a locale such as `en-US` selects English) and
remembers a manual choice per browser (`localStorage`, key
`token-usage:language`). Every visible string goes through the panel dictionary,
including the notes about the official reading and the models without a price.
Those notes travel as `{ code, params }` in the summary payload instead of
sentences, so a client renders them in the language it is showing.

## How the numbers are built

1. On mount the Host lists the session logs, skips every session whose log did
   not change (same size on disk), and reads the rest. Only `assistant/message`
   events with provider usage become rows. Inherited events from a fork are
   skipped, and rows are deduplicated by message id.
2. Live `session/event` appends update the index immediately; writes are atomic
   and debounced.
3. The browser calls `GET /token-usage/summary` every `refreshSeconds`. The
   route is read-only and returns aggregate numbers only.
4. `GET /token-usage/health` reports the discovered accounts, whether their
   credential reference is configured, the scan state and the client bundle
   presence. It never returns the key.

The index lives in `$DSH_HOME/token-usage/index.json` and is rebuilt from the
session logs when missing or corrupt.

## The provider endpoint

The documented Command Code Provider API has no usage route. The official CLI
reads its quota from account routes that are not documented:

```
GET /alpha/whoami?limits=1
GET /alpha/billing/credits
GET /alpha/billing/subscriptions
GET /alpha/usage/summary?since=<ISO>
```

The same API key authenticates them. They are internal to the CLI and can change
without notice. The adapter is isolated, keeps the last good response, marks it
stale and falls back to the local estimate when a read fails. Set
`remote.enabled: false` to stay local only.

## Prices

`pricing/command-code.json` is generated from the public model registry. Refresh
it with:

```
node scripts/build-pricing.mjs --fetch
node scripts/build-pricing.mjs --check
```

The profile stores, per model: input, output, cache-read and cache-write rates
per million tokens; context tiers with an explicit token limit; UTC peak windows;
and a promotion multiplier when the registry carries a discount. Rates are a
snapshot. When the provider changes prices, regenerate the profile.

The money in the meters and in the cycle card is the provider's. The per-model
cost is an estimate: exact tokens multiplied by the profile. The panel shows
today's provider number next to the local estimate so the difference is visible.
Title generation, aborted attempts and retries may not appear in the session log,
which is why the provider number wins.

## Privacy

The summary route returns costs, counts, tokens, model ids, provider route ids
and quota windows. No prompt, session title, file path, e-mail or user id leaves
the Host, and the credential never reaches the browser.

## Development

```
npm test                 # unit tests, no network
node scripts/verify.mjs  # manifest, resources, price profile, key leakage
node scripts/probe-remote.mjs   # provider read, normalized (needs a DSH key)
node scripts/verify-data.mjs    # local logs against the provider summary
```

The probe and the data cross-check are development tools for a DSH installation;
they read the local session store and the DSH credential file.

## Releases

Every release is an annotated tag `v<version>` plus a GitHub Release whose notes
come from `CHANGELOG.md`. A profile pins `github:owner/repo#v<version>`, so the
code that runs is a named release rather than whatever the branch held at install
time.

```sh
git tag -a v1.1.0 -m "v1.1.0"
git push origin v1.1.0
```

Then bump the tag in the consuming profile's dependency line and run
`pnpm -C ~/.dsh/profiles/web install`.

## License

MIT. See [LICENSE](./LICENSE).

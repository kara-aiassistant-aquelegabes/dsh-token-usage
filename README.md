# Token Usage for DSH

Panel for DeepSeek Harness (DSH) that shows token usage and spend for a Command
Code plan and an OpenCode Go plan: the 5-hour window, the weekly window, the
billing cycle, a 30-day series and a per-model breakdown.

It has two data sources:

- the durable DSH session log, which records the provider-reported token usage of
  every model call, for every route;
- the provider account API: the routes used by the Command Code CLI report
  dollar quota, reset times and credited spend; the documented OpenCode Go
  route reports the percentage used in each window and its reset time.

The panel uses the provider numbers for quota and, when the provider reports
money, for spend. The local log drives the per-day and per-model breakdown.
OpenCode Go has no dollar spend route: its three meters are provider
percentages, while the dollar value of its local breakdown is an estimate at
the published Go token prices. When a provider API is unreachable, the last
good reading stays visible and the breakdown keeps working.

## Requirements

- DSH 0.3.x with the `web` profile (the bundle settings page uses the
  `plugins.bundle.config` slot).
- At least one supported provider configured in DSH: Command Code routes whose
  base URL points at `api.commandcode.ai`, or the `opencode-go` route.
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
and groups every supported route into one account per adapter. A route is
recognized by its base URL or by a known provider id; `opencode-go` is
recognized even when the route has no `baseURL`, as in the built-in DSH
provider. The credential name comes from that route's `apiKeyEnv` (with
`OPENCODE_API_KEY` as the OpenCode fallback), so the plugin never owns a route
list or a key value.

Discovery repeats on every summary and health request, so a provider route
added while DSH keeps running enters its owning account on the next request
without a plugin reload or a restart. The price profiles rebuild only when
the discovered account set actually changes, and an empty or failed
rediscovery keeps the accounts already in memory.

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
      creditsHistory: true
      cyclesKept: 24
      # credential: ''      # empty: use each route's apiKeyEnv
      # baseURL: ''         # empty: use the route's origin
    panels:                  # every section defaults to visible
      windows: true
      periods: true
      purchased: true
      moat: true
      reconciliation: true
      daily: true
      models: true
      cycles: true
    accounts: []             # empty: discover from the provider configuration
```

## Settings page

The Plugins page for `@kara/dsh-token-usage` renders the bundle settings, and
the gear in the panel header opens it and scrolls to the form. The form has three
tabs:

- **General:** `timeZone` (free text) and `refreshSeconds` (number, 10 to 3600).
- **Remote:** `remote.timeoutMs` (number, 1000 to 30000), `remote.cacheSeconds`
  (number, 10 to 600) and `remote.cyclesKept` (number, 1 to 120).
- **Options:** every independent switch, grouped under labeled subsections.
  **Remote reading** holds `remote.enabled` and `remote.creditsHistory`; **Visible
  panels** holds one native switch per section of the usage page: the quota
  windows, period totals, purchased credit, MOAT card, today reconciliation
  line, 30-day series, model table and cycle history. All eight start visible.
  The panel header, provider picker, errors, scan state and footer notes stay
  visible because they are status or controls, not panels. The MOAT card is
  exclusive to the Command Code account.

The panel header pairs the icon-only refresh button and the settings gear in
one non-wrapping action group, refresh on the left and the gear last. A save in
**Options** refreshes the usage page without a reload: the Host summary
includes the normalized panel flags and the page reloads them after the
configuration change. If every section is hidden, the page shows a localized
message and keeps the gear shortcut available. The values live under `panels`
in the plugin configuration; a missing entry means visible.

Edits stay staged until **Save**, which writes the changed fields through the
Host configuration service with the revision the draft was read at;
**Restore** drops the staged edits. When the configuration service or the
`token-usage` namespace is unavailable, the page shows a localized message
instead of the form.

Four settings stay YAML-only and are not part of the form: `accounts`,
`dataDir`, `remote.credential` and `remote.baseURL`. Edit them in the bundle
row's `config` block in `cordis.patch.yml` (or the profile patch that applies
it).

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
They are dollar ceilings and have no meaning for the OpenCode Go percentage
meters.

An OpenCode Go override follows the same shape, without `fallbackCaps`:

```yaml
    accounts:
      - id: opencode-go
        displayName: OpenCode Go
        adapter: opencode-go
        pricing: opencode-go
        providers: [opencode-go]
        apiKeyEnv: OPENCODE_GO_API_KEY
        baseURL: https://opencode.ai
```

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

## Interface language

The panel follows the Harness interface language and has no language picker of
its own. The dictionaries cover `en`, `pt`, `es` and `zh`; the bundle metadata
files under `locale/` use the same four ids. Every visible string goes through
the host `t` function, including the notes about the official reading and the
models without a price. Those notes travel as `{ code, params }` in the summary
payload instead of sentences, so a client renders them in the active host
locale. Number, money, date and duration formatting also use the active host
locale.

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

OpenCode Go uses its documented usage route with the same key used for
inference:

```
GET https://opencode.ai/inference/go/v1/usage
```

The response has three meters: `rolling` (the 5-hour window), `weekly` and
`monthly`. Each carries a percentage, a status (`ok` or `rate-limited`) and a
reset time. The route identifies the client by its `User-Agent`; the adapter
sends `dsh-token-usage`, because generic HTTP clients are refused.

The adapter keeps the last good percentage reading in the same per-account
cache as the other provider. A failed refresh marks it stale and reports the
failure on that account only. OpenCode Go has no credit balance to put in the
Command Code credit history, so its readings are not written there.

## OpenCode Go

The three OpenCode Go meters are official provider percentages. They cover all
usage on the plan, including calls made outside DSH. The monthly cycle shown in
the header starts one calendar month before the reset reported by the provider.

Calls made through the DSH route `opencode-go` form the local breakdown: tokens,
requests, days and models. Their dollar amount is an estimate from exact tokens
and the public Go token prices, and is labelled as an estimate. OpenCode Go does
not expose a dollar quota, plan name or credit balance on that route, so the
panel does not invent them and does not show the Command Code credit or
membership cards for this account.

The meters remain visible when no DSH call has been recorded yet. In that case
the page shows the official percentages and an empty local breakdown message
instead of hiding the quota.

## Prices

`pricing/command-code.json` is generated from the public model registry. Refresh
it with:

```
node scripts/build-pricing.mjs --fetch
node scripts/build-pricing.mjs --source=/path/to/registry.json
node scripts/build-pricing.mjs --check
```

`--source` reads an archived registry file instead of the docs page. The
plugin's maintainer container keeps that archive at
`/app/data/internal-info/dsh-command-code-models/data/registry.json`.

The profile stores, per model: input, output, cache-read and cache-write rates
per million tokens; context tiers with an explicit token limit; UTC peak windows;
and a promotion multiplier when the registry carries a discount. Rates are a
snapshot. When the provider changes prices, regenerate the profile.

The MOAT member price list comes from `https://commandcode.ai/moat`. It is a
separate source with its own flags, because the registry does not carry it:

```
node scripts/build-pricing.mjs --moat-fetch          # read the live list
node scripts/build-pricing.mjs --moat=page.html      # read a saved page
```

A build without either flag carries the previous MOAT section forward, so a
regeneration never silently drops the member rates. The page is joined to the
registry by model name, with an explicit alias table for the names that differ;
a model the page lists and the profile cannot place fails the build.

`pricing/opencode-go.json` is generated from the public Go model list at
`https://opencode.ai/inference/go/v1/models`:

```
node scripts/build-opencode-pricing.mjs                  # fetch and write
node scripts/build-opencode-pricing.mjs --check          # validate the local file, no network
node scripts/build-opencode-pricing.mjs --check --fetch  # compare with the live list
```

The profile carries the same facts as the price profile above: rates per
million tokens, context tiers and UTC peak windows. Models with more than one
cache-write TTL are left unpriced and listed in `skipped`, because a DSH usage
row has no TTL to choose the right rate; calls to them show the unpriced-model
note instead of a guessed cost. A peak condition the profile cannot represent
fails the build and names the model.

The money in the meters and in the cycle card is the provider's. The per-model
cost is an estimate: exact tokens multiplied by the profile. The panel shows
today's provider number next to the local estimate so the difference is visible.
Title generation, aborted attempts and retries may not appear in the session log,
which is why the provider number wins.

## On-demand credit and the membership

The provider reports three balances: plan credit, purchased credit and free
credit. The plan pool is what the meters already show. Purchased credit is a
separate pool, only spent once the plan credit is gone, and the panel shows:

- the balance left, in the cycle card and in its own card;
- how much of the cycle spend came from it, from the summary's
  `totalPurchasedCredits`, which is the one window where the provider splits the
  spend by credit bucket.

The provider has no purchase list. `GET /alpha/billing/invoices`, `/purchases`,
`/transactions` and `/topups` answer 404, so the panel never claims to list
top-ups: it shows the spend, which is a provider number, and the balance, which is
another provider number.

The MOAT card prices the cycle's member-model calls twice: once at the registry
list rate and once at the rate the MOAT page publishes. The difference is
reported as `savedUsd`, and it is an **estimate against the published list
price**. It is not what the provider says it saved you.

What the panel cannot know, and does not claim:

- how the provider actually bills a plan call. The account API exposes balances
  and a cycle total, never a before and after. `/alpha/moat/summary`,
  `/alpha/billing/moat` and `/alpha/usage/moat` are 404, so the number the
  membership page shows in the browser has no route behind it;
- whether the rate on the membership page applies to plan credit or to bought
  credit, or whether the struck-out price is a list price or a peak one. The page
  describes the offer as wholesale pricing, and for DeepSeek V4.1 Flash its
  struck-out cache rate is exactly the registry list rate, which points at a
  comparison rather than a discount on the plan.

The `applied` verdict is only given when the provider's plan spend matches the
member price within 15%. Every other case, including when the provider never
answered, is reported as an estimate.

The provider also has no cycle history. `GET /alpha/usage/summary` returns the
cycle that starts at the subscription period and ignores a custom `since` inside
it, and its `daily` array is always empty. The plugin therefore keeps its own
history in `$DSH_HOME/token-usage/credits.json`: one entry per account and cycle,
written when a reading changes something, capped at `remote.cyclesKept` entries
(24 by default). `remote.creditsHistory: false` turns it off.

## Choosing a provider

The Host lists every account it discovered, one per provider adapter whose routes
appear in the profile's model configuration. The usage page header shows a
searchable `Provider` selector when two or more accounts are discovered, so the
active provider can be changed from the plugin page itself. The choice is
remembered per browser (`localStorage`, key `token-usage:account`) and falls
back to the first account with usage when the saved one is gone.

Adding a provider is a Host change, not a client one: create
`lib/adapters/<id>.js` exporting the same contract as `command-code.js` (plus
the quota unit and matching provider ids), register it in
`lib/adapters/index.js`, and give it a price profile. Discovery, the picker and
the route pick it up without touching `client.js`.

## Privacy

The summary route returns costs, counts, tokens, model ids, provider route ids,
quota windows and the credit balances and cycle history described above. No
prompt, session title, file path, e-mail or user id leaves the Host, and the
credential never reaches the browser.

## Development

```
npm test                 # unit tests, no network
node scripts/verify.mjs  # manifest, resources, price profile, key leakage
node scripts/build-opencode-pricing.mjs --check  # committed Go profile is valid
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
git tag -a v1.3.0 -m "v1.3.0"
git push origin v1.3.0
```

Then bump the tag in the consuming profile's dependency line and run
`pnpm -C ~/.dsh/profiles/web install`.

## License

MIT. See [LICENSE](./LICENSE).

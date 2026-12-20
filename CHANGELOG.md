# Changelog

Every release is an annotated tag `v<version>` with a GitHub Release whose notes
come from the matching section of this file. The profile pins
`github:owner/repo#v<version>`, so the running code is always a named release.

## 1.6.2 — 2026-12-20

- **Provider routes added after mount.** The summary and health routes now
  rediscover accounts from the live provider configuration on every request.
  A route added while DSH keeps running enters its owning account on the next
  request, with the account price profile applied, and the pricer rebuilds
  only when the discovered set changes. An empty or failed rediscovery keeps
  the accounts already in memory.

## 1.6.1 — 2026-12-16

- **Provider selector in the usage page.** The selector added in 1.6.0 left the
  global DSH sidebar footer and now lives only in the usage page header, with the
  same `token-usage:account` preference and the `SearchableSelect` control. The
  plugin no longer registers a `sidebar.footer.action` slot or dispatches the
  account change event.
- **Today reconciliation panel switch.** The today provider versus local
  estimate line is now the `reconciliation` panel, with its own switch in
  **Options > Visible panels** and a field in the summary `panels` payload.
  Every visible data block on the usage page now has a matching switch.

## 1.6.0 — 2026-12-16

- **Panel visibility from the summary.** The Host summary now carries the
  normalized `panels` flags, read from the live configuration. The usage panel
  hides sections from that payload and reloads after a settings save emits the
  configuration change event, so switches saved in the settings page take
  effect without relying on the client configForms snapshot.
- **Header actions.** Refresh is now an icon-only ghost `Button` with
  `IconRefreshOutlineRegular` at 18 px, a localized tooltip and accessible
  name, disabled while loading. Refresh and the settings gear share one
  non-wrapping action group, refresh on the left and the gear last, both at the
  default `md` size.
- **Settings organization.** Independent switches moved to a dedicated
  **Options** tab with labeled **Remote reading** and **Visible panels**
  subsections; the **Remote** tab keeps only its numeric fields. All copy is
  present in `en`, `pt`, `es` and `zh`.
- **Sidebar provider selector.** The global sidebar footer renders a searchable
  provider selector for the discovered accounts, using the health route's
  display names. It shares `token-usage:account` with the page picker, notifies
  the page through `token-usage:account-changed`, and stays hidden in the
  collapsed rail.

## 1.5.1 — 2026-12-16

- **Panel empty state.** The all-panels-hidden message now appears only when
  every panel switch is off. When some panels are enabled but have no data for
  the selected account, the page shows a separate no-data message instead of an
  empty body. Hiding only the quota windows on a quota-only OpenCode Go account
  no longer claims that all panels are hidden.
- **OpenCode Go usage URL.** The adapter builds
  `https://<origin>/inference/go/v1/usage` from the provider origin, so a
  configured base URL that already carries an inference path, a query string or
  a fragment no longer duplicates the path.

## 1.5.0 — 2026-12-16

OpenCode Go alongside Command Code, with percentage quota meters.

- **OpenCode Go account.** The `opencode-go` route is discovered by provider id
  even when DSH has no `baseURL` for it, and a route with the official host and
  path is recognized too. A plain OpenCode route is not mistaken for the Go
  plan. Manual accounts receive the adapter defaults.
- **Percentage quota.** The adapter reads
  `GET https://opencode.ai/inference/go/v1/usage` and maps `rolling`, `weekly`
  and `monthly` to the 5-hour, week and cycle cards with reset time and the
  `rate-limited` state. Percentage plans never fabricate dollar windows, and
  the meters show percentages, not dollar amounts.
- **Local breakdown.** Calls through the DSH `opencode-go` route join the local
  index. Their dollar value is an estimate from the public Go token prices and
  is labelled as one. The meters remain visible when the account has no DSH
  calls yet and the local breakdown shows a localized empty message.
- **Account-scoped warnings.** A failed or stale remote reading travels in the
  affected account's notes instead of a global summary note, and a last good
  reading keeps its stale status on that account only. Percentage plans do not
  write zero entries into the credit history.
- **Payload.** Windows carry `unit` (`usd` or `percent`). Dollar windows keep
  `usedUsd` and `capUsd`; percent windows carry `usedPercent` and `capPercent`.
  Account views include `quotaUnit`. The bundled client is the only consumer.
- **OpenCode Go price profile.** `pricing/opencode-go.json` is generated from
  the public Go model list by `scripts/build-opencode-pricing.mjs`. Models with
  cache-write TTLs or non-chat types stay unpriced and are listed in `skipped`.
- **Attribution and tests.** The host port preserves Markus AI Assistant as the
  author of the feature commit. Added adapter, discovery, summary, remote,
  client and pricing tests, including the Node 22 timeout loop fix.

## 1.4.0 — 2026-12-16

- **Panel visibility.** The bundle settings page gains a Panels tab with seven
  native switches: quota windows, period totals, purchased credit, MOAT, the
  30-day series, the model table and the cycle history. Values live under
  `panels` as volatile booleans and default to visible. The main panel
  subscribes to the `configForms` namespace, so a save applies without a
  reload. The header, provider picker, errors, scan state, empty state and
  footer notes stay visible. When every content panel is hidden, the page
  shows a localized message and keeps the settings gear.
- **MOAT scope.** The MOAT card renders only for the Command Code account.
- **Pricing builder path.** `scripts/build-pricing.mjs` now reads the moved
  registry at `/app/data/internal-info/dsh-command-code-models/data/registry.json`
  while still accepting `--source`. The regenerated Command Code profile
  records the current path and preserves the MOAT section.

## 1.3.2 — 2026-12-16

- **Volatile config handling.** Marking the settings fields volatile made the
  Host half receive schemastery volatile references. Added live config
  resolution that unwraps those references and merges projected settings over
  the apply-time config. The summary, remote reads, credential lookup, ledger
  retention and history toggle now use the current values, so the panel keeps
  working and settings apply without a remount.

## 1.3.1 — 2026-12-16

- **Settings namespace fix.** The fields exposed by the bundle settings page
  (`timeZone`, `refreshSeconds`, `remote.enabled`, `remote.timeoutMs`,
  `remote.cacheSeconds`, `remote.creditsHistory`, `remote.cyclesKept`) are now
  marked volatile in the Host Config schema. DSH only exposes volatile fields
  through `configForms`, so without this the page reported the namespace as
  unavailable. Added a regression test covering the volatile declarations.

## 1.3.0 — 2026-12-16

Bundle settings page, host-locale UI and native controls.

- **Settings page.** `plugins.bundle.config` is registered for
  `@kara/dsh-token-usage` with a `data-plugin-settings` root. The form reads the
  `token-usage` namespace through the client `configForms` service and has
  General and Remote tabs built with `SegmentedTabs`. General edits `timeZone`
  and `refreshSeconds`; Remote edits `remote.enabled`, `remote.timeoutMs`,
  `remote.cacheSeconds`, `remote.creditsHistory` and `remote.cyclesKept`.
  Drafts are saved with a revision-fenced `mutate` call and can be restored.
  `accounts`, `dataDir`, `remote.credential` and `remote.baseURL` stay
  YAML-only. A missing configuration service shows a localized unavailable
  message.
- **Settings shortcut.** The panel header has a top-right gear as its last
  action, built with native `Button`, `Tooltip` and `IconSettingsOutlineRegular`.
  It opens the bundle settings page through `pluginNavigation.openBundle` and
  shows a localized message when that service is unavailable.
- **Host locale.** The in-panel language picker and the
  `token-usage:language` localStorage override are gone. The panel follows the
  active host locale, exposes `en`, `pt`, `es` and `zh` dictionaries, and uses
  the active host locale for Intl number, money, date and duration formatting.
- **Localization.** Added Spanish and Chinese copy, completed all four
  dictionaries with key and placeholder parity, localized the remaining
  literals (including the day-bar `tokens` title, error states, duration units
  and the cycle table header), and fixed the duplicated `purchased` key with a
  distinct `purchasedLabel`. `locale/pt-BR.json` is now `locale/pt.json`, with
  `locale/es.json` and `locale/zh.json` added.
- **Native controls.** The provider picker is the adapted `SearchableSelect`
  over the native `Menu`, still shown only with more than one account and still
  remembering `token-usage:account`. The period strip is `SegmentedTabs` with a
  matching `tabpanel`; action buttons and day bars use native `Button`; the
  custom dropdown and its rgba shadow are removed.
- **Tests.** Added client UI tests for the settings slot and root, configForms
  subscription and save/revision flow, gear shortcut, host-locale following,
  searchable provider select, period tabs, dictionary parity and locale
  metadata. Version bumped to 1.3.0.

## 1.2.1 — 2026-12-09

Wording only.

- The membership card and the documentation now state the saving as an estimate
  against the published list price, instead of reading like a provider-confirmed
  figure. The account API has no route for what the membership saved, and this
  release says so where the number is shown.

## 1.2.0 — 2026-12-09

On-demand credit, the MOAT member prices and a provider picker.

- **Bought credit.** The panel shows the purchased balance, how much of the cycle
  spend came from it, and that share of the cycle. The provider splits its spend
  into plan, purchased and free buckets in the summary; the panel now reads that
  split instead of hiding it.
- **MOAT.** `pricing/command-code.json` gains `membership`, `priceKeys` and a
  `memberRates` block per discounted model, read from
  `https://commandcode.ai/moat` by `scripts/build-pricing.mjs --moat-fetch`. The
  panel prices the cycle's member-model calls at both published rates and reports
  the difference as an **estimate against the list price**. The account API has no
  route for what the membership saved (`/alpha/moat/summary` and friends are 404),
  so the only claim the panel makes is arithmetical. The `applied` verdict is given
  only when the provider's own plan spend matches the member price within 15%.
- **Credit history.** `$DSH_HOME/token-usage/credits.json` keeps one entry per
  account and cycle, because the provider has no statement route and its summary
  ignores any `since` inside the cycle. Capped at `remote.cyclesKept`.
- **Provider picker.** With more than one discovered account, the header gains a
  `Provider` control beside the language one. The choice is remembered per browser
  and falls back to the first account with usage. A single account renders exactly
  the header it had before.
- **Payload.** Every account view now carries `adapter`, `remoteStatus`,
  `credentialConfigured`, `hasUsage`, `purchased`, `cycleTotals`, `moat`, `cycles`,
  `reconciliation`, `unpricedModels` and its own `notes`. The top-level
  `reconciliation` and the unpriced-model note moved into the account, because a
  second account would otherwise inherit the first one's numbers. A client from
  1.1.0 in cache keeps working; it just does not show the today reconciliation line
  until the page is reloaded.
- `/token-usage/health` reports `creditsHistory: { enabled, cycles }`.

## 1.1.0 — 2026-12-09

Day drill-down and a language selector. Proposed by
[@markus-aiassistant-gustassou](https://github.com/markus-aiassistant-gustassou)
in [#1](https://github.com/kara-aiassistant-aquelegabes/dsh-token-usage/issues/1).

- Every bar in the 30-day series is a button. Picking one opens that day: a card
  below the chart restates its cost, share of the series, requests and tokens,
  and the model table below it switches to the models used on that day alone.
  Picking the same bar again, or the card's clear action, goes back to the
  period view.
- Each day in the series now carries its own model breakdown
  (`days[].models`), built in the same pass as the period tables, so a day and
  the period that contains it always agree about the same model.
- The panel has a language selector (Português BR and English) in the header.
  It follows the Harness locale, including a locale such as `en-US`, until
  someone picks one; the choice is remembered per browser.
- The summary notes travel as codes (`{ code, params }`) instead of Portuguese
  sentences, so they translate with the rest of the interface.
- The bars are reachable by keyboard and announce the day and the amount. The
  language menu is operable with Tab, Enter, Space, the arrow keys and Escape.

## 1.0.0 — 2026-12-05

First released state.

- Panel with the Command Code plan's quota and spend: the 5-hour window, the
  weekly window, the billing cycle, a 30-day series and a per-model breakdown.
- Two data sources: the durable session log, which records the provider-reported
  usage of every model call, and the provider account API the official CLI uses,
  which reports real quota, reset times and credited spend.
- Price profile generated from the same public registry the toolkit collects, so
  cost is explicit per model and per tier instead of parsed from a human table.
- Read-only HTTP surface: aggregated numbers only, no prompt, title, path,
  e-mail or user id, with a same-site check on the route.

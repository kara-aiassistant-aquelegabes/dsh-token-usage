# Changelog

Every release is an annotated tag `v<version>` with a GitHub Release whose notes
come from the matching section of this file. The profile pins
`github:owner/repo#v<version>`, so the running code is always a named release.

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

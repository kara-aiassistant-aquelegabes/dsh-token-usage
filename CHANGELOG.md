# Changelog

Every release is an annotated tag `v<version>` with a GitHub Release whose notes
come from the matching section of this file. The profile pins
`github:owner/repo#v<version>`, so the running code is always a named release.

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

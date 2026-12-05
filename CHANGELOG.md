# Changelog

Every release is an annotated tag `v<version>` with a GitHub Release whose notes
come from the matching section of this file. The profile pins
`github:owner/repo#v<version>`, so the running code is always a named release.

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

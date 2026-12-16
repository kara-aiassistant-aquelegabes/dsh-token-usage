/**
 * Plugin configuration.
 *
 * Nothing about a deployment's routes, credential name, or base URL is required
 * here: the Host discovers Command Code routes from the DSH provider
 * configuration and reads the credential name from the route that owns them.
 * The optional fields exist for a deployment that wants to override discovery,
 * and for a provider with no discovery path at all.
 *
 * @module @kara/dsh-token-usage/config
 */
import z from '@deepseek-ai/schemastery';

/** @param {string} text */
const text = (description) => z.string().default('').description(description);

export const Config = z.object({
  timeZone: z
    .string()
    .default('America/Sao_Paulo')
    .description('Time zone used for the day, week and month buckets. The provider windows are absolute and do not depend on it.')
    .volatile(),
  dataDir: text('Directory of the usage index. Empty writes to token-usage inside DSH_HOME.'),
  refreshSeconds: z
    .number()
    .min(10)
    .max(3600)
    .default(60)
    .description('Panel refresh interval in the browser.')
    .volatile(),
  remote: z
    .object({
      enabled: z.boolean().default(true).description('Reads the official quota and summary from the provider API. Turning it off leaves only local measurement.').volatile(),
      credential: text('Credential used by every account. Empty uses each discovered route apiKeyEnv.'),
      baseURL: text('Provider API host. Empty uses the origin of the route discovered in the DSH provider.'),
      timeoutMs: z.number().min(1000).max(30000).default(8000).description('Deadline of each remote reading.').volatile(),
      cacheSeconds: z.number().min(10).max(600).default(60).description('Cache lifetime of the remote reading.').volatile(),
      creditsHistory: z
        .boolean()
        .default(true)
        .description('Keeps one entry per provider cycle in credits.json, because the provider API has no purchase or cycle history of its own.')
        .volatile(),
      cyclesKept: z
        .number()
        .min(1)
        .max(120)
        .default(24)
        .description('Cycles kept per account in the credit history.')
        .volatile(),
    })
    .description('Official source of quota and cost.'),
  panels: z
    .object({
      windows: z.boolean().default(true).description('Show the quota windows section.').volatile(),
      periods: z.boolean().default(true).description('Show the period totals section.').volatile(),
      purchased: z.boolean().default(true).description('Show the purchased credit card.').volatile(),
      moat: z.boolean().default(true).description('Show the MOAT membership card.').volatile(),
      reconciliation: z.boolean().default(true).description('Show the today provider versus local estimate line.').volatile(),
      daily: z.boolean().default(true).description('Show the 30-day series and the selected-day detail.').volatile(),
      models: z.boolean().default(true).description('Show the model table and its period tabs.').volatile(),
      cycles: z.boolean().default(true).description('Show the cycle history.').volatile(),
    })
    .description('Sections shown on the usage page. Missing entries are visible.'),
  accounts: z
    .array(
      z.object({
        id: z.string().description('Account identifier used by the panel.'),
        displayName: text('Name shown in the panel. Empty uses the id.'),
        adapter: text('Remote adapter. Empty means local measurement only.'),
        pricing: text('Price profile at pricing/<name>.json. Empty means no estimated cost.'),
        plan: text('Plan identifier, for display and for the derived label only.'),
        providers: z
          .array(z.string())
          .default([])
          .description('DSH provider routes that belong to this account. Empty uses the discovered routes.'),
        apiKeyEnv: text('Account credential. Empty uses the apiKeyEnv of the discovered route.'),
        baseURL: text('Account API host. Empty uses the origin of the discovered route.'),
        fallbackCaps: z
          .object({
            fiveHourUsd: z.number().min(0).default(0).description('Ceiling of the 5 hour window when the provider API does not answer.'),
            weeklyUsd: z.number().min(0).default(0).description('Ceiling of the weekly window when the API does not answer.'),
            cycleUsd: z.number().min(0).default(0).description('Ceiling of the cycle when the API does not answer.'),
            cycleDay: z.number().min(1).max(28).default(1).description('Day of the month the cycle starts on, when the API does not say.'),
          })
          .description('Reserve ceilings, used only when the remote reading fails.'),
      }),
    )
    .default([])
    .description('Provider accounts. Empty discovers the Command Code routes in the DSH provider and groups them by host.'),
});

export default Config;

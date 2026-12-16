/**
 * Snapshot assembly.
 *
 * One pass over the index rows produces the account view the panel consumes:
 * provider windows, calendar periods, a 30-day series, and per-model totals.
 * Money comes from the provider's own summary when a reading is available; the
 * local estimate fills the breakdown and keeps the panel useful when the
 * provider host is unreachable.
 *
 * @module @kara/dsh-token-usage/summary
 */
import { createCalendar, rollingWindow } from './windows.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const SERIES_DAYS = 30;
const PANEL_IDS = ['windows', 'periods', 'purchased', 'moat', 'reconciliation', 'daily', 'models', 'cycles'];

/**
 * @param {object} options
 * @param {object[]} options.rows
 * @param {object} options.config
 * @param {object[]} [options.accounts] effective accounts (discovered or manual).
 * @param {object} options.pricer
 * @param {object} options.remote snapshot from the remote source.
 * @param {object} options.scan scanner state.
 * @param {number} options.now
 * @param {{ id: string, configured: boolean }[]} [options.credentials] credential presence per account.
 * @param {object} [options.ledger] credit history, for the cycle list.
 */
export function buildSummary({ rows, config, pricer, remote, scan, now, accounts: effective, credentials, ledger }) {
  const calendar = createCalendar(config.timeZone ?? 'America/Sao_Paulo');
  const accounts = Array.isArray(effective) && effective.length > 0 ? effective : configuredAccounts(config);
  const configured = credentialMap(credentials);
  const groups = new Map();
  for (const account of accounts) groups.set(account.id, []);

  for (const row of rows) {
    const account = accountOf(row.provider, accounts);
    if (account === null) continue;
    groups.get(account.id).push(row);
  }

  const todayStart = calendar.startOfDay(now);
  const last7Start = now - 7 * DAY;
  const seriesStart = calendar.startOfDay(now - (SERIES_DAYS - 1) * DAY);

  const views = [];
  const unpriced = new Set();
  /** @type {Map<string, string[]>} models a given account had no price for */
  const unpricedByAccount = new Map();
  for (const account of accounts) {
    const list = groups.get(account.id) ?? [];
    list.sort((left, right) => left.at - right.at);
    const missing = new Set();
    const priced = list.map((row) => {
      const pair = typeof pricer.costPair === 'function' ? pricer.costPair(account.id, row) : null;
      const estimate = pair ?? pricer.cost(account.id, row);
      if (!estimate.priced) {
        unpriced.add(row.model);
        missing.add(row.model);
      }
      return {
        ...row,
        usd: pair === null ? estimate.usd : pair.listUsd,
        memberUsd: pair === null ? estimate.usd : pair.memberUsd,
        member: pair?.member === true,
      };
    });
    unpricedByAccount.set(account.id, [...missing].sort());

    const remoteAccount = remote.accounts?.[account.id] ?? null;
    const periodStart = remoteAccount?.period?.start
      ? Date.parse(remoteAccount.period.start)
      : calendar.cycleStart(now, account.fallbackCaps?.cycleDay ?? 1);
    const periodEnd = remoteAccount?.period?.end
      ? Date.parse(remoteAccount.period.end)
      : calendar.cycleEnd(periodStart, account.fallbackCaps?.cycleDay ?? 1);

    const windows = windowsOf({
      account,
      priced,
      remoteAccount,
      now,
      periodStart,
      periodEnd,
    });

    const periods = {
      today: periodOf(priced, todayStart, now, remoteAccount?.today ?? null),
      last7: periodOf(priced, last7Start, now, null),
      cycle: periodOf(priced, periodStart, now, remoteAccount?.periodTotals ?? null),
      all: periodOf(priced, Number.NEGATIVE_INFINITY, now, null),
    };

    const days = seriesOf(priced, calendar, seriesStart, now);
    const modelsByPeriod = {
      today: modelsOf(priced, todayStart, now),
      last7: modelsOf(priced, last7Start, now),
      cycle: modelsOf(priced, periodStart, now),
      all: modelsOf(priced, Number.NEGATIVE_INFINITY, now),
    };

    // The membership economy is estimated for the cycle only: a day or the
    // whole history mixes billing rules, and comparing today's member rate
    // against spend billed under a different one would flatter the number.
    const moat = moatOf({ account, pricer, priced, periodStart, now, remoteAccount });
    const remoteStatus = remoteStatusOf(remote, account.id, remoteAccount);
    const accountNotes = notesOf({ unpriced: unpricedByAccount.get(account.id), remoteAccount });
    const remoteNote = remoteNoteOf(remoteStatus);
    if (remoteNote !== null) accountNotes.push(remoteNote);

    views.push({
      id: account.id,
      displayName: account.displayName || account.id,
      adapter: account.adapter || null,
      quotaUnit: account.quotaUnit || 'usd',
      plan: remoteAccount?.plan?.label ?? planLabel(account.plan),
      planId: remoteAccount?.plan?.id ?? account.plan ?? null,
      pricing: account.pricing || null,
      providers: [...new Set(list.map((row) => row.provider))].sort(),
      remoteStatus,
      credentialConfigured: configured.get(account.id) ?? null,
      hasUsage: list.length > 0,
      period: {
        start: periodStart,
        end: periodEnd,
      },
      windows,
      credits: remoteAccount?.credits ?? null,
      purchased: remoteAccount?.purchased ?? null,
      cycleTotals: remoteAccount?.cycleTotals ?? null,
      moat,
      cycles: cyclesOf(ledger, account.id),
      periods,
      days,
      modelsByPeriod,
      requests: list.length,
      lastAt: list.length === 0 ? null : list[list.length - 1].at,
      reconciliation:
        remoteAccount?.today === null || remoteAccount?.today === undefined
          ? null
          : {
              date: calendar.dateKey(now),
              providerUsd: remoteAccount.today.usd,
              localUsd: periods.today.localUsd,
            },
      unpricedModels: unpricedByAccount.get(account.id) ?? [],
      notes: accountNotes,
    });
  }

  // Notes travel as codes, not sentences: the panel translates them with the
  // same dictionary as the rest of the interface, so the language selector
  // reaches the warnings too. A note that belongs to one account carries its
  // id, so a panel showing another account does not report its state.
  const notes = [];
  if (scan.state === 'error') notes.push({ code: 'noteScanError', scope: 'global' });
  else if (scan.errors > 0) notes.push({ code: 'noteScanErrors', params: { value: scan.errors }, scope: 'global' });

  return {
    generatedAt: now,
    timeZone: calendar.zone,
    scan: {
      state: scan.state,
      sessions: scan.sessions,
      done: scan.done,
      total: scan.total,
      messages: scan.messages,
      errors: scan.errors,
      startedAt: scan.startedAt,
      finishedAt: scan.finishedAt,
    },
    remote: {
      status: remote.status,
      fetchedAt: remote.fetchedAt ?? null,
      ageMs: remote.fetchedAt ? Math.max(0, now - remote.fetchedAt) : null,
      errors: remote.errors ?? {},
    },
    accounts: views,
    unpricedModels: [...unpriced].sort(),
    notes,
    panels: panelsOf(config),
  };
}

/**
 * Normalized visibility of the usage page sections. Missing entries stay
 * visible, matching the Config schema defaults.
 *
 * @param {object} config
 */
function panelsOf(config) {
  const source = config?.panels !== null && typeof config?.panels === 'object' ? config.panels : {};
  const panels = {};
  for (const id of PANEL_IDS) panels[id] = source[id] !== false;
  return panels;
}

/**
 * Provider reading state of one account, for the provider picker.
 *
 * @param {object} remote @param {string} accountId @param {object|null} remoteAccount
 */
function remoteStatusOf(remote, accountId, remoteAccount) {
  if (remote.status === 'disabled') return 'disabled';
  if (remote.errors?.[accountId] !== undefined) return remoteAccount === null || remoteAccount === undefined ? 'error' : 'stale';
  if (remoteAccount === null || remoteAccount === undefined) return remote.status === 'error' ? 'error' : 'empty';
  return 'ok';
}

/** @param {string} status */
function remoteNoteOf(status) {
  if (status === 'error') return { code: 'noteRemoteError' };
  if (status === 'stale') return { code: 'noteRemoteStale' };
  if (status === 'disabled') return { code: 'noteRemoteDisabled' };
  return null;
}

/**
 * Which account references a credential, keyed by account id.
 *
 * @param {{ id: string, configured: boolean }[]|undefined} credentials
 */
function credentialMap(credentials) {
  const map = new Map();
  for (const item of credentials ?? []) {
    if (typeof item?.id === 'string') map.set(item.id, item.configured === true);
  }
  return map;
}

/**
 * Notes that belong to one account.
 *
 * @param {{ unpriced: string[], remoteAccount: object|null }} input
 */
function notesOf({ unpriced, remoteAccount }) {
  const out = [];
  if (Array.isArray(unpriced) && unpriced.length > 0) {
    out.push({ code: 'noteUnpriced', params: { models: unpriced.join(', ') } });
  }
  const purchased = remoteAccount?.purchased;
  if (purchased !== null && purchased !== undefined && purchased.source === 'summary' && purchased.spentCycle > 0) {
    const kind = remoteAccount?.cycleTotals?.purchased > 0 ? 'summary' : 'balance';
    out.push({ code: kind === 'summary' ? 'notePurchasedFromSummary' : 'notePurchasedFromBalance' });
  }
  return out;
}

/**
 * How much the membership price list saved in the cycle, and whether the
 * provider numbers agree that it was applied.
 *
 * The estimate is always labelled as one: it is the local rows priced twice.
 * The verdict compares the plan bucket the provider billed (monthly credits)
 * with the same rows priced at the member rate. When the two land within 15%
 * the provider charging those rows at the member rate is the only explanation
 * the data supports; otherwise the panel says it cannot tell, which is honest
 * and still useful.
 *
 * @param {{ account: object, pricer: object, priced: object[], periodStart: number, now: number, remoteAccount: object|null }} input
 */
function moatOf({ account, pricer, priced, periodStart, now, remoteAccount }) {
  const membership = typeof pricer.membershipOf === 'function' ? pricer.membershipOf(account.id) : null;
  const members = typeof pricer.memberModels === 'function' ? pricer.memberModels(account.id) : new Set();
  const rows = priced.filter((row) => row.at >= periodStart && row.at <= now && row.member === true && row.usd !== null);
  const models = [...new Set(rows.map((row) => row.model))].sort();
  const listUsd = rows.reduce((total, row) => total + (row.usd ?? 0), 0);
  const memberUsd = rows.reduce((total, row) => total + (row.memberUsd ?? row.usd ?? 0), 0);
  const savedUsd = Math.max(0, listUsd - memberUsd);
  const estimate = {
    calls: rows.length,
    models,
    listUsd,
    memberUsd,
    savedUsd,
    savedShare: listUsd > 0 ? savedUsd / listUsd : 0,
  };

  const planSpent = remoteAccount?.cycleTotals?.monthly;
  let applied = 'unavailable';
  let ratio = null;
  if (typeof planSpent === 'number' && planSpent > 0 && memberUsd > 0 && rows.length > 0) {
    ratio = planSpent / memberUsd;
    if (ratio >= 0.85 && ratio <= 1.15) applied = 'provider';
  }

  return {
    membership,
    memberModels: [...members].sort(),
    estimate,
    planSpentUsd: typeof planSpent === 'number' ? planSpent : null,
    ratio,
    applied,
  };
}

/**
 * The durable cycle history of one account, newest first.
 *
 * @param {object|undefined} ledger @param {string} accountId
 */
function cyclesOf(ledger, accountId) {
  if (ledger === null || ledger === undefined || typeof ledger.cyclesOf !== 'function') return [];
  try {
    return ledger.cyclesOf(accountId);
  } catch {
    return [];
  }
}

/** @param {object} config */
function configuredAccounts(config) {
  const configured = Array.isArray(config.accounts) ? config.accounts.filter((item) => typeof item?.id === 'string') : [];
  if (configured.length > 0) return configured;
  return [
    {
      id: 'local',
      displayName: 'Local',
      providers: [],
      fallbackCaps: { fiveHourUsd: 0, weeklyUsd: 0, cycleUsd: 0, cycleDay: 1 },
    },
  ];
}

/** @param {string} provider @param {object[]} accounts */
function accountOf(provider, accounts) {
  for (const account of accounts) {
    if (Array.isArray(account.providers) && account.providers.includes(provider)) return account;
  }
  return accounts[0] ?? null;
}

/**
 * Provider windows when the reading is available, rebuilt windows otherwise.
 *
 * @param {object} options
 */
function windowsOf({ account, priced, remoteAccount, now, periodStart, periodEnd }) {
  const caps = account.fallbackCaps ?? {};
  const remoteWindows = new Map((remoteAccount?.windows ?? []).map((window) => [window.id, window]));
  const output = [];

  for (const id of ['fiveHour', 'weekly', 'monthly']) {
    const official = remoteWindows.get(id);
    if (official !== undefined) {
      output.push({ ...official, unit: official.unit ?? (account.quotaUnit || 'usd'), source: 'provider' });
      continue;
    }
    if (account.quotaUnit === 'percent') continue;
    if (id === 'monthly') {
      const used = sumUsd(priced, periodStart, now);
      output.push({
        id: 'monthly',
        label: 'Ciclo',
        unit: 'usd',
        usedUsd: used.usd ?? 0,
        capUsd: Number(caps.cycleUsd) || 0,
        resetsAt: periodEnd,
        exceeded: false,
        source: 'estimate',
      });
      continue;
    }
    const duration = id === 'fiveHour' ? 5 * HOUR : 7 * DAY;
    const from = id === 'fiveHour' ? now - 7 * DAY : now - 14 * DAY;
    const relevant = priced.filter((row) => row.at >= from);
    const window = rollingWindow(
      relevant.map((row) => ({ at: row.at, usd: row.usd ?? 0 })),
      now,
      duration,
    );
    output.push({
      id,
      label: id === 'fiveHour' ? '5 horas' : 'Semana',
      unit: 'usd',
      usedUsd: window.usedUsd,
      capUsd: id === 'fiveHour' ? Number(caps.fiveHourUsd) || 0 : Number(caps.weeklyUsd) || 0,
      resetsAt: window.resetsAt,
      exceeded: false,
      source: 'estimate',
    });
  }
  return output;
}

/**
 * One reporting period. Money prefers the provider summary; tokens always come
 * from the local rows so the per-model breakdown adds up.
 *
 * @param {object[]} rows
 * @param {number} from
 * @param {number} to
 * @param {{ usd: number } | null} official
 */
function periodOf(rows, from, to, official) {
  const local = sumUsd(rows, from, to);
  const tokens = sumTokens(rows, from, to);
  return {
    usd: official?.usd ?? local.usd,
    usdSource: official === null ? 'estimate' : 'provider',
    localUsd: local.usd,
    requests: tokens.requests,
    unpricedRequests: local.unpriced,
    tokens: tokens.tokens,
  };
}

/** @param {object[]} rows @param {number} from @param {number} to */
function sumUsd(rows, from, to) {
  let usd = 0;
  let priced = 0;
  let unpriced = 0;
  for (const row of rows) {
    if (row.at < from || row.at > to) continue;
    if (row.usd === null || row.usd === undefined) {
      unpriced += 1;
      continue;
    }
    usd += row.usd;
    priced += 1;
  }
  return { usd: priced === 0 && unpriced > 0 ? null : usd, priced, unpriced };
}

/** @param {object[]} rows @param {number} from @param {number} to */
function sumTokens(rows, from, to) {
  const tokens = emptyTokens();
  let requests = 0;
  for (const row of rows) {
    if (row.at < from || row.at > to) continue;
    requests += 1;
    tokens.input += row.input;
    tokens.output += row.output;
    tokens.cacheRead += row.cacheRead;
    tokens.cacheWrite += row.cacheWrite;
    tokens.reasoning += row.reasoning;
  }
  tokens.total = tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite;
  return { requests, tokens };
}

/**
 * One row per local day in the series range.
 *
 * Each day also carries its own model breakdown, so the panel can open a single
 * day without a second request or a separate route.
 *
 * @param {object[]} rows @param {object} calendar @param {number} from @param {number} to
 */
function seriesOf(rows, calendar, from, to) {
  const buckets = new Map();
  for (let cursor = from; cursor <= to; cursor = calendar.addDays(cursor, 1)) {
    buckets.set(calendar.dateKey(cursor), {
      date: calendar.dateKey(cursor),
      usd: 0,
      tokens: emptyTokens(),
      requests: 0,
      models: new Map(),
    });
  }
  for (const row of rows) {
    if (row.at < from || row.at > to) continue;
    const key = calendar.dateKey(row.at);
    const bucket = buckets.get(key);
    if (bucket === undefined) continue;
    bucket.requests += 1;
    bucket.usd += row.usd ?? 0;
    bucket.tokens.input += row.input;
    bucket.tokens.output += row.output;
    bucket.tokens.cacheRead += row.cacheRead;
    bucket.tokens.cacheWrite += row.cacheWrite;
    bucket.tokens.reasoning += row.reasoning ?? 0;
    bucket.tokens.total += row.input + row.output + row.cacheRead + row.cacheWrite;
    accumulateModel(bucket.models, row);
  }
  return [...buckets.values()].map((bucket) => ({
    date: bucket.date,
    usd: bucket.usd,
    tokens: bucket.tokens,
    requests: bucket.requests,
    models: modelRows(bucket.models),
  }));
}

/**
 * Add one priced row to a per-model accumulator.
 *
 * Both the day series and the period tables use it, so a day and the period
 * that contains it always agree about the same model.
 *
 * @param {Map<string, object>} models
 * @param {object} row
 */
function accumulateModel(models, row) {
  let entry = models.get(row.model);
  if (entry === undefined) {
    entry = {
      model: row.model,
      requests: 0,
      usd: 0,
      priced: 0,
      unpriced: 0,
      tokens: emptyTokens(),
      providers: new Set(),
    };
    models.set(row.model, entry);
  }
  entry.requests += 1;
  entry.providers.add(row.provider);
  entry.tokens.input += row.input;
  entry.tokens.output += row.output;
  entry.tokens.cacheRead += row.cacheRead;
  entry.tokens.cacheWrite += row.cacheWrite;
  entry.tokens.reasoning += row.reasoning ?? 0;
  entry.tokens.total += row.input + row.output + row.cacheRead + row.cacheWrite;
  if (row.usd === null || row.usd === undefined) entry.unpriced += 1;
  else {
    entry.usd += row.usd;
    entry.priced += 1;
  }
  return entry;
}

/**
 * Turn an accumulator into the public model rows, most expensive first.
 *
 * @param {Map<string, object>} models
 */
function modelRows(models) {
  return [...models.values()]
    .map((entry) => ({
      model: entry.model,
      requests: entry.requests,
      usd: entry.priced === 0 ? null : entry.usd,
      unpriced: entry.unpriced,
      tokens: entry.tokens,
      providers: [...entry.providers],
    }))
    .sort((left, right) => (right.usd ?? 0) - (left.usd ?? 0) || right.requests - left.requests);
}

/** @param {object[]} rows @param {number} from @param {number} to */
function modelsOf(rows, from, to) {
  const models = new Map();
  for (const row of rows) {
    if (row.at < from || row.at > to) continue;
    accumulateModel(models, row);
  }
  return modelRows(models);
}

/** @param {string} plan */
function planLabel(plan) {
  if (typeof plan !== 'string' || plan.length === 0) return null;
  const match = /^individual-([a-z]+)(?:-v\d+)?$/i.exec(plan);
  if (match === null) return plan;
  return match[1].toUpperCase() === 'GOAT' ? 'GOAT' : match[1].charAt(0).toUpperCase() + match[1].slice(1);
}

function emptyTokens() {
  return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0, total: 0 };
}

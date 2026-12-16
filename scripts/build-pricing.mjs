#!/usr/bin/env node
/**
 * Generate the price profile from the provider's published model registry.
 *
 * The registry is the same JSON the Command Code docs embed in the plan page;
 * the model toolkit already collects it. This script keeps the plugin
 * self-contained: it reads the archived copy by default and can fetch the live
 * page with `--fetch`. Pass `--source=<file>` for an archive in another place.
 *
 * The profile is explicit. Tiers carry a token limit, peak windows carry UTC
 * clock ranges, and nothing here parses a human table at runtime.
 *
 * The MOAT member price list is a second, editorial source: a page with one row
 * per discounted model. It is joined to the registry here and written into the
 * same profile, so the runtime never fetches a marketing page.
 *
 * Usage:
 *   node scripts/build-pricing.mjs                  # registry only, keeps the MOAT section
 *   node scripts/build-pricing.mjs --source=<file>  # registry from a saved archive
 *   node scripts/build-pricing.mjs --fetch          # registry from the docs page
 *   node scripts/build-pricing.mjs --moat-fetch     # plus the live MOAT price list
 *   node scripts/build-pricing.mjs --moat=<file>    # plus the MOAT list from a saved page
 *   node scripts/build-pricing.mjs --check          # fail if the file is stale
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseMoatPage, MOAT_URL } from './lib/moat-page.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const DEFAULT_SOURCE = '/app/data/internal-info/dsh-command-code-models/data/registry.json';
const OUT = path.join(ROOT, 'pricing', 'command-code.json');
const DOCS = 'https://commandcode.ai/docs/plans/goat';
const MOAT_PER_MONTH_USD = 5;

const args = process.argv.slice(2);
const useFetch = args.includes('--fetch');
const check = args.includes('--check');
const moatFetch = args.includes('--moat-fetch');
const moatFile = args.find((arg) => arg.startsWith('--moat='))?.slice('--moat='.length);
const sourceArg = args.find((arg) => arg.startsWith('--source='))?.slice('--source='.length);
const archive = sourceArg ?? DEFAULT_SOURCE;
const useArchive = useFetch === false && fs.existsSync(archive);

/**
 * Alias for a model whose page name and registry id share no common form.
 * Kept explicit so a rename shows up as a failed build, not a silent remap.
 */
const MOAT_ALIASES = {
  'z.ai:glm-5.3-flash': 'z-ai/glm-5.3-flash',
  'z.ai:glm-5.3': 'zai-org/GLM-5.3',
  'inclusionai:ling-3.1-flash-1019': 'inclusionai/ling-3.1-flash-1019',
  'inclusionai:ling-3.1-flash': 'inclusionai/ling-3.1-flash',
  'deepseek:deepseek-v4.1-flash': 'deepseek/deepseek-v4.1-flash',
  'moonshot ai:kimi-k3': 'moonshotai/Kimi-K3',
};

const records = useArchive ? readRegistry(archive) : await fetchRegistry();
if (records.length === 0) {
  console.error('no model in the registry');
  process.exit(2);
}

const generatedAt = new Date().toISOString();
const profile = {
  version: 1,
  account: 'command-code',
  currency: 'USD',
  unit: 1_000_000,
  generatedAt,
  source: {
    kind: useArchive ? 'archive' : 'docs',
    path: useArchive ? archive : DOCS,
    models: records.length,
  },
  membership: null,
  priceKeys: {},
  models: {},
};

for (const record of records) {
  if (typeof record?.id !== 'string') continue;
  const input = number(record.inputCost);
  const output = number(record.outputCost);
  if (input === null || output === null) continue;
  profile.models[record.id] = {
    input,
    output,
    cacheRead: number(record.cacheReadCost) ?? 0,
    cacheWrite: number(record.cacheWriteCost),
    tiers: tiersOf(record),
    peak: peakOf(record),
    multiplier: multiplierOf(record),
    ...(record.deal && typeof record.deal === 'object' && typeof record.deal.label === 'string'
      ? { deal: record.deal.label }
      : {}),
  };
}

// The MOAT list is an editorial page, not a data API: only its own fetch keeps
// it current. A build that does not ask for it carries the previous section
// forward instead of silently dropping every discount rate.
if (!moatFetch && moatFile === undefined) {
  carryMoat(profile, readJsonSafe(OUT));
} else {
  const moat = await buildMoat();
  profile.membership = moat.membership;
  profile.priceKeys = moat.priceKeys;
  for (const [id, rates] of Object.entries(moat.memberRates)) {
    if (profile.models[id] !== undefined) profile.models[id].memberRates = rates;
  }
}

const serialized = `${JSON.stringify(profile, null, 2)}\n`;

if (check) {
  let current = '';
  try {
    current = fs.readFileSync(OUT, 'utf8');
  } catch {
    console.error(`profile missing: ${OUT}`);
    process.exit(1);
  }
  const normalize = (text) => {
    const parsed = JSON.parse(text);
    delete parsed.generatedAt;
    delete parsed.source;
    if (parsed.membership !== null && parsed.membership !== undefined) delete parsed.membership.fetchedAt;
    return JSON.stringify(parsed, null, 2);
  };
  if (normalize(current) !== normalize(serialized)) {
    console.error('price profile out of date; run node scripts/build-pricing.mjs');
    process.exit(1);
  }
  console.log(`profile up to date (${Object.keys(profile.models).length} models)`);
  process.exit(0);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, serialized);
console.log(`profile written: ${OUT}`);
console.log(
  `${Object.keys(profile.models).length} models, ${countPeak(profile)} with peak, ${countTiers(profile)} with tiers, ${countMember(profile)} with a member rate`,
);

/**
 * Copy the MOAT section of the previous profile onto a freshly built one.
 *
 * @param {object} target @param {object|null} source
 */
function carryMoat(target, source) {
  if (source === null) return;
  target.membership = source.membership ?? null;
  target.priceKeys = source.priceKeys ?? {};
  for (const [id, entry] of Object.entries(source.models ?? {})) {
    if (entry?.memberRates !== undefined && target.models[id] !== undefined) {
      target.models[id].memberRates = entry.memberRates;
    }
  }
}

/**
 * Read the MOAT price list and join it to the registry models.
 *
 * The page titles a model as "Vendor: Model Name" and the registry ids carry the
 * vendor as a prefix, so the join normalises both sides and resolves the few
 * names that still differ through an explicit alias table. A model the page
 * lists and the profile cannot place would silently lose its discount, which is
 * worse than a failed build, so it fails.
 */
async function buildMoat() {
  const html = moatFile === undefined ? await fetchMoat() : readMoatFile(moatFile);
  const rows = parseMoatPage(html);
  if (rows.length === 0) {
    console.error('the MOAT page carried no price row');
    process.exit(2);
  }

  const byKey = new Map();
  for (const record of records) {
    if (typeof record?.id !== 'string') continue;
    const keys = [normalize(record.id), normalize(record.id.split('/').pop() ?? ''), normalize(record.name ?? '')];
    for (const key of keys) if (key.length > 0 && !byKey.has(key)) byKey.set(key, record.id);
  }

  const priceKeys = {};
  const memberRates = {};
  const unmatched = [];
  for (const row of rows) {
    const id = resolve(row, byKey);
    if (id === undefined) {
      unmatched.push(`${row.slug} (${row.label})`);
      continue;
    }
    priceKeys[row.slug] = id;
    memberRates[id] = {
      input: row.member.input,
      output: row.member.output,
      cacheRead: row.member.cacheRead,
      cacheWrite: null,
      band: row.band,
      savePercent: row.savePercent,
    };
  }
  if (unmatched.length > 0) {
    console.error(`MOAT: model with no registry counterpart: ${unmatched.join(', ')}`);
    process.exit(2);
  }

  return {
    membership: {
      id: 'moat',
      label: 'MOAT',
      perMonthUsd: MOAT_PER_MONTH_USD,
      source: MOAT_URL,
      fetchedAt: generatedAt,
    },
    priceKeys,
    memberRates,
  };
}

/** @param {object} row @param {Map<string,string>} byKey */
function resolve(row, byKey) {
  const alias = MOAT_ALIASES[normalize(row.label)];
  if (alias !== undefined) return alias;
  // "Vendor: Model" against "vendor/model": try the joined form first, then the
  // model name alone.
  const parts = row.label.split(':');
  if (parts.length === 2) {
    const joined = `${normalize(parts[0])}/${normalize(parts[1])}`.toLowerCase();
    for (const id of byKey.values()) {
      if (id.toLowerCase() === joined) return id;
    }
    const byModel = byKey.get(normalize(parts[1]));
    if (byModel !== undefined) return byModel;
  }
  return byKey.get(normalize(row.slug));
}

/** @param {string} text */
function normalize(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, '')
    .trim();
}

async function fetchMoat() {
  const response = await fetch(MOAT_URL, { headers: { 'user-agent': 'dsh-token-usage price builder' } });
  if (!response.ok) {
    console.error(`the MOAT page answered ${response.status}`);
    process.exit(2);
  }
  return response.text();
}

/** @param {string} file */
function readMoatFile(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (error) {
    console.error(`could not read ${file}: ${error.message}`);
    process.exit(2);
  }
}

/** @param {string} file */
function readJsonSafe(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** @param {string} file */
function readRegistry(file) {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(raw) ? raw : (raw.models ?? []);
  } catch (error) {
    console.error(`could not read ${file}: ${error.message}`);
    process.exit(2);
  }
}

async function fetchRegistry() {
  const response = await fetch(DOCS);
  if (!response.ok) {
    console.error(`the registry page answered ${response.status}`);
    process.exit(2);
  }
  const records = embeddedRecords(await response.text());
  const byId = new Map();
  for (const record of records) if (typeof record.id === 'string') byId.set(record.id, record);
  if (byId.size === 0) {
    console.error('the page did not carry the registry');
    process.exit(2);
  }
  return [...byId.values()];
}

/**
 * The docs page embeds the registry as escaped JSON objects.
 *
 * @param {string} html
 */
function embeddedRecords(html) {
  const unescaped = html.replace(/\\"/g, '"').replace(/\\n/g, '\n');
  const records = [];
  let at = 0;
  for (;;) {
    const start = unescaped.indexOf('{"slug":"', at);
    if (start < 0) break;
    let depth = 0;
    let insideString = false;
    let escaped = false;
    let end = start;
    for (; end < unescaped.length; end += 1) {
      const ch = unescaped[end];
      if (insideString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') insideString = false;
        continue;
      }
      if (ch === '"') insideString = true;
      else if (ch === '{') depth += 1;
      else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          end += 1;
          break;
        }
      }
    }
    try {
      records.push(JSON.parse(unescaped.slice(start, end)));
    } catch {
      /* skip a malformed embedded object */
    }
    at = end;
  }
  return records;
}

/** @param {any} record */
function tiersOf(record) {
  const tiers = Array.isArray(record.tiers) ? record.tiers.filter((tier) => tier?.rates) : [];
  if (tiers.length === 0) {
    return [
      {
        maxPromptTokens: null,
        rates: {
          input: number(record.inputCost) ?? 0,
          output: number(record.outputCost) ?? 0,
          cacheRead: number(record.cacheReadCost) ?? 0,
          cacheWrite: number(record.cacheWriteCost),
        },
      },
    ];
  }
  let previous = null;
  return tiers.map((tier, index) => {
    const rates = {
      input: number(tier.rates.input) ?? 0,
      output: number(tier.rates.output) ?? 0,
      cacheRead: number(tier.rates.cacheRead) ?? 0,
      cacheWrite: number(tier.rates.cacheWrite),
    };
    const context = String(tier.context ?? '');
    const upTo = /≤\s*([\d.]+)\s*K/i.exec(context);
    const above = /&gt;|>\s*([\d.]+)\s*K/i.exec(context);
    let maxPromptTokens = null;
    if (upTo !== null) {
      maxPromptTokens = Math.round(Number(upTo[1]) * 1000);
      previous = maxPromptTokens;
    } else if (above !== null) {
      maxPromptTokens = null;
    } else if (index === tiers.length - 1) {
      maxPromptTokens = null;
    } else {
      maxPromptTokens = previous;
    }
    return { maxPromptTokens, rates };
  });
}

/** @param {any} record */
function peakOf(record) {
  const tod = record?.timeOfDay;
  if (tod === null || tod === undefined || typeof tod !== 'object') return null;
  const peak = tod.peak;
  if (peak === null || peak === undefined || typeof peak !== 'object') return null;
  const windows = clockWindows(String(tod.windows ?? ''));
  if (windows.length === 0) return null;
  return {
    effective: typeof tod.effective === 'string' ? tod.effective : null,
    days: peakDays(String(tod.windows ?? '')),
    windows,
    rates: {
      input: number(peak.input) ?? 0,
      output: number(peak.output) ?? 0,
      cacheRead: number(peak.cacheRead) ?? 0,
      cacheWrite: number(peak.cacheWrite),
    },
  };
}

/** @param {string} text */
function clockWindows(text) {
  const out = [];
  for (const match of text.matchAll(/(\d{1,2})[–-](\d{1,2})/g)) {
    const from = Number(match[1]);
    const to = Number(match[2]);
    if (from > 23 || to > 24 || from >= to) continue;
    out.push([`${String(from).padStart(2, '0')}:00`, `${String(to % 24).padStart(2, '0')}:00`]);
  }
  return out;
}

/** @param {string} text */
function peakDays(text) {
  if (/Mon[–-]Fri/i.test(text)) return [1, 2, 3, 4, 5];
  if (/Mon[–-]Sun/i.test(text)) return [0, 1, 2, 3, 4, 5, 6];
  if (/Sat[–-]Sun/i.test(text)) return [0, 6];
  return [0, 1, 2, 3, 4, 5, 6];
}

/** @param {any} record */
function multiplierOf(record) {
  const deal = record?.deal;
  if (deal === null || deal === undefined || typeof deal !== 'object') return 1;
  if (deal.free === true) return 0;
  const discount = number(deal.discountPercent);
  if (discount === null) return 1;
  return Math.max(0, 1 - discount / 100);
}

/** @param {unknown} value */
function number(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/** @param {any} profile */
function countPeak(profile) {
  return Object.values(profile.models).filter((model) => model.peak !== null).length;
}

/** @param {any} profile */
function countTiers(profile) {
  return Object.values(profile.models).filter((model) => (model.tiers ?? []).length > 1).length;
}

/** @param {any} profile */
function countMember(profile) {
  return Object.values(profile.models).filter((model) => model.memberRates !== undefined).length;
}

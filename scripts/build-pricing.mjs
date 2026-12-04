#!/usr/bin/env node
/**
 * Generate the price profile from the provider's published model registry.
 *
 * The registry is the same JSON the Command Code docs embed in the plan page;
 * the toolkit at /app/data/command-code already collects it. This script keeps
 * the plugin self-contained: it reads the archived copy by default and can
 * fetch the live page with `--fetch`.
 *
 * The profile is explicit. Tiers carry a token limit, peak windows carry UTC
 * clock ranges, and nothing here parses a human table at runtime.
 *
 * Usage:
 *   node scripts/build-pricing.mjs            # from the archived registry
 *   node scripts/build-pricing.mjs --fetch    # from the docs page
 *   node scripts/build-pricing.mjs --check    # fail if the file is stale
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const DEFAULT_SOURCE = '/app/data/command-code/dados/registry.json';
const OUT = path.join(ROOT, 'pricing', 'command-code.json');
const DOCS = 'https://commandcode.ai/docs/plans/goat';

const args = process.argv.slice(2);
const useFetch = args.includes('--fetch');
const check = args.includes('--check');
const sourceArg = args.find((arg) => arg.startsWith('--source='))?.slice('--source='.length);
const archive = sourceArg ?? DEFAULT_SOURCE;
const useArchive = useFetch === false && fs.existsSync(archive);

const records = useArchive ? readRegistry(archive) : await fetchRegistry();
if (records.length === 0) {
  console.error('nenhum modelo no registro');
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

const serialized = `${JSON.stringify(profile, null, 2)}\n`;

if (check) {
  let current = '';
  try {
    current = fs.readFileSync(OUT, 'utf8');
  } catch {
    console.error(`perfil ausente: ${OUT}`);
    process.exit(1);
  }
  const normalize = (text) => {
    const parsed = JSON.parse(text);
    delete parsed.generatedAt;
    delete parsed.source;
    return JSON.stringify(parsed, null, 2);
  };
  if (normalize(current) !== normalize(serialized)) {
    console.error('perfil de precos desatualizado; rode node scripts/build-pricing.mjs');
    process.exit(1);
  }
  console.log(`perfil em dia (${Object.keys(profile.models).length} modelos)`);
  process.exit(0);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, serialized);
console.log(`perfil gravado: ${OUT}`);
console.log(`${Object.keys(profile.models).length} modelos, ${countPeak(profile)} com pico, ${countTiers(profile)} com faixas`);

/** @param {string} file */
function readRegistry(file) {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(raw) ? raw : (raw.models ?? []);
  } catch (error) {
    console.error(`nao consegui ler ${file}: ${error.message}`);
    process.exit(2);
  }
}

async function fetchRegistry() {
  const response = await fetch(DOCS);
  if (!response.ok) {
    console.error(`pagina do registro respondeu ${response.status}`);
    process.exit(2);
  }
  const records = embeddedRecords(await response.text());
  const byId = new Map();
  for (const record of records) if (typeof record.id === 'string') byId.set(record.id, record);
  if (byId.size === 0) {
    console.error('a pagina nao trouxe o registro');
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

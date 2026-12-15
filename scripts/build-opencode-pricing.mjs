#!/usr/bin/env node
/**
 * Generate or check the OpenCode Go price profile.
 *
 *   node scripts/build-opencode-pricing.mjs                  fetch and write
 *   node scripts/build-opencode-pricing.mjs --source=<file>  use a saved response
 *   node scripts/build-opencode-pricing.mjs --check          validate the local file, no network
 *   node scripts/build-opencode-pricing.mjs --check --fetch  compare with the live list
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildProfile, MODELS_URL } from './lib/opencode-pricing.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(ROOT, 'pricing', 'opencode-go.json');
const USER_AGENT = 'dsh-token-usage/1.3.0 price builder';

const args = process.argv.slice(2);
const check = args.includes('--check');
const fetchLive = args.includes('--fetch');
const sourceArg = args.find((arg) => arg.startsWith('--source='))?.slice('--source='.length);

if (check && !fetchLive && sourceArg === undefined) {
  const current = readProfile();
  if (current === null) process.exit(1);
  const models = Object.keys(current.models ?? {});
  if (current.account !== 'opencode-go' || current.version !== 1 || models.length === 0) {
    console.error('the OpenCode profile is missing, incomplete or for another account');
    process.exit(1);
  }
  console.log(`perfil local valido (${models.length} modelos, ${current.skipped?.length ?? 0} sem preco)`);
  console.log('para comparar com o provedor: node scripts/build-opencode-pricing.mjs --check --fetch');
  process.exit(0);
}

const records = sourceArg !== undefined ? readSource(sourceArg) : await fetchModels();
if (records === null) process.exit(2);
const { profile, skipped } = buildProfile(records, {
  generatedAt: new Date().toISOString(),
  source: { kind: sourceArg !== undefined ? 'file' : 'api', path: sourceArg ?? MODELS_URL },
});

if (check) {
  const current = readProfile();
  if (current === null) process.exit(1);
  if (normalize(current) !== normalize(profile)) {
    console.error('o perfil do OpenCode esta desatualizado; rode node scripts/build-opencode-pricing.mjs');
    process.exit(1);
  }
  console.log(`perfil atualizado (${Object.keys(profile.models).length} modelos)`);
  process.exit(0);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `${JSON.stringify(profile, null, 2)}\n`);
console.log(`profile written: ${OUT}`);
console.log(
  `${Object.keys(profile.models).length} models, ${countPeak(profile)} with peak, ${countTiers(profile)} with tiers, ${skipped.length} skipped`,
);
for (const item of skipped) console.log(`sem preco: ${item.model} (${item.reason})`);

async function fetchModels() {
  try {
    const response = await fetch(MODELS_URL, {
      headers: { accept: 'application/json', 'user-agent': USER_AGENT },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) {
      console.error(`the OpenCode model list answered ${response.status}`);
      return null;
    }
    return recordsOf(await response.json());
  } catch (error) {
    console.error(`could not read the OpenCode model list: ${error?.message ?? error}`);
    return null;
  }
}

/** @param {string} file */
function readSource(file) {
  try {
    return recordsOf(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch (error) {
    console.error(`could not read ${file}: ${error?.message ?? error}`);
    return null;
  }
}

/** @param {any} raw */
function recordsOf(raw) {
  const records = Array.isArray(raw) ? raw : raw?.data;
  if (!Array.isArray(records)) {
    console.error('the OpenCode model list has no data array');
    return null;
  }
  return records;
}

function readProfile() {
  try {
    return JSON.parse(fs.readFileSync(OUT, 'utf8'));
  } catch (error) {
    console.error(`could not read ${OUT}: ${error?.message ?? error}`);
    return null;
  }
}

/** @param {object} value */
function normalize(value) {
  const copy = structuredClone(value);
  delete copy.generatedAt;
  if (copy.source !== null && typeof copy.source === 'object') {
    delete copy.source.generatedAt;
    delete copy.source.path;
  }
  return JSON.stringify(copy, null, 2);
}

/** @param {object} profile */
function countPeak(profile) {
  return Object.values(profile.models).filter((model) => model.peak !== null).length;
}

/** @param {object} profile */
function countTiers(profile) {
  return Object.values(profile.models).filter((model) => model.tiers.length > 1).length;
}

#!/usr/bin/env node
/**
 * Independent cross-check of the local index against the provider.
 *
 * Reads the durable logs with the shared zstd codec, skips the inherited prefix
 * of a seeded Session, deduplicates by message id, and prints token totals per
 * month and per model. It then asks the provider for its own totals over the
 * same windows and shows the difference. This is the script that decides
 * whether the panel's local breakdown is sane; it is not part of `npm test`.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createPricer } from '../lib/pricing.js';
import { createCalendar } from '../lib/windows.js';
import { read } from '../lib/adapters/command-code.js';

const SESSIONS = process.env.DSH_HOME ? path.join(process.env.DSH_HOME, 'sessions') : '/root/.dsh/sessions';
const TZ = 'America/Sao_Paulo';
const calendar = createCalendar(TZ);
const pricer = createPricer(new URL('../pricing/', import.meta.url), [{ id: 'cc', pricing: 'command-code' }]);
const now = Date.now();
const todayStart = calendar.startOfDay(now);

const seen = new Set();
const rows = [];
let files = 0;

for (const workspace of fs.readdirSync(SESSIONS)) {
  const workspacePath = path.join(SESSIONS, workspace);
  if (!fs.statSync(workspacePath).isDirectory()) continue;
  for (const session of fs.readdirSync(workspacePath)) {
    const sessionPath = path.join(workspacePath, session);
    if (!fs.statSync(sessionPath).isDirectory()) continue;
    const log =
      fs.readdirSync(sessionPath).find((name) => name === 'session.v4.jsonl.zstd') ??
      fs.readdirSync(sessionPath).find((name) => name.endsWith('.jsonl.zstd'));
    if (log === undefined) continue;
    files += 1;
    const text = zlib.zstdDecompressSync(fs.readFileSync(path.join(sessionPath, log))).toString('utf8');
    let seedBoundary = 0;
    for (const line of text.split('\n')) {
      if (line === '' || !line.includes('"session/end-seed"')) continue;
      try {
        const event = JSON.parse(line);
        if (event.data?.inherited === true) seedBoundary = Math.max(seedBoundary, event.seq);
      } catch {
        /* ignore */
      }
    }
    for (const line of text.split('\n')) {
      if (line === '' || !line.includes('"usage"')) continue;
      let event;
      try {
        event = JSON.parse(line);
      } catch {
        continue;
      }
      if (event.type !== 'assistant/message' || event.data?.usage === undefined) continue;
      if (event.seq <= seedBoundary) continue;
      const source = event.data.message?.source;
      if (source === undefined) continue;
      const id = event.data.message?.id ?? `${session}:${event.seq}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const usage = event.data.usage;
      rows.push({
        id,
        at: event.time,
        provider: source.provider,
        model: source.model,
        input: usage.inputTokens ?? 0,
        output: usage.outputTokens ?? 0,
        cacheRead: usage.cacheReadTokens ?? 0,
        cacheWrite: usage.cacheWriteTokens ?? 0,
        reasoning: usage.reasoningTokens ?? 0,
      });
    }
  }
}

rows.sort((left, right) => left.at - right.at);
const withCost = rows.map((row) => ({ ...row, usd: pricer.cost('cc', row).usd }));
const months = new Map();
const models = new Map();
for (const row of withCost) {
  const month = calendar.monthKey(row.at);
  months.set(month, (months.get(month) ?? 0) + (row.usd ?? 0));
  const entry = models.get(row.model) ?? { requests: 0, usd: 0, tokens: 0 };
  entry.requests += 1;
  entry.usd += row.usd ?? 0;
  entry.tokens += row.input + row.output + row.cacheRead + row.cacheWrite;
  models.set(row.model, entry);
}

const today = withCost.filter((row) => row.at >= todayStart);
const sum = (list, key) => list.reduce((total, row) => total + (row[key] ?? 0), 0);

console.log(`sessões lidas: ${files}, mensagens com uso: ${rows.length}`);
console.log('meses (estimativa local):');
for (const [month, usd] of [...months].sort()) console.log(`  ${month}  US$ ${usd.toFixed(2)}`);
console.log('modelos:');
for (const [model, entry] of [...models].sort((a, b) => b[1].usd - a[1].usd).slice(0, 8)) {
  console.log(`  ${model}  ${entry.requests} chamadas  ${(entry.tokens / 1e6).toFixed(1)}M tokens  US$ ${entry.usd.toFixed(2)}`);
}
console.log(
  `hoje local: ${today.length} chamadas, ${((sum(today, 'input') + sum(today, 'cacheRead') + sum(today, 'cacheWrite')) / 1e6).toFixed(1)}M entrada, ${(sum(today, 'output') / 1e6).toFixed(2)}M saída, estimativa US$ ${sum(today, 'usd').toFixed(2)}`,
);

const key = credential();
if (key === undefined) {
  console.log('sem credencial: comparação com o provedor ignorada');
  process.exit(0);
}

try {
  const view = await read({ apiKey: key, sinceToday: new Date(todayStart).toISOString() });
  console.log(
    `provedor hoje: ${view.today?.requests} requisições, ${(view.today?.tokensIn / 1e6).toFixed(1)}M entrada, ${(view.today?.tokensOut / 1e6).toFixed(2)}M saída, US$ ${view.today?.usd?.toFixed(2)}`,
  );
  console.log(
    `diferença de dinheiro hoje: US$ ${((view.today?.usd ?? 0) - sum(today, 'usd')).toFixed(2)} (${(((view.today?.usd ?? 0) / Math.max(sum(today, 'usd'), 0.01) - 1) * 100).toFixed(1)}%)`,
  );
} catch (error) {
  console.log(`provedor indisponível: ${error?.message ?? error}`);
}

function credential() {
  const fromEnv = process.env.COMMAND_CODE_API_KEY;
  if (typeof fromEnv === 'string' && fromEnv.length > 0) return fromEnv;
  try {
    const text = fs.readFileSync(path.join(process.env.DSH_HOME ?? '/root/.dsh', '.credentials.yaml'), 'utf8');
    const refs = [...text.matchAll(/^\s{2}([A-Z][A-Z0-9_]*):\s*(\S+)\s*$/gm)];
    const match =
      refs.find(([, name]) => /COMMAND_?CODE/i.test(name)) ??
      refs.find(([, name]) => /COMMAND/i.test(name));
    return match === undefined ? undefined : match[2].replace(/^['"]|['"]$/g, '');
  } catch {
    return undefined;
  }
}

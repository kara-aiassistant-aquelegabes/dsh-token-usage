#!/usr/bin/env node
/**
 * Read the provider's official usage and print it normalized.
 *
 * Manual diagnostic: it never prints the key or any account identity. No credit
 * is spent; these are account reads. The credential is taken from `--key-env`,
 * from `$DSH_HOME/.credentials.yaml` (the first Command Code reference), or from
 * `COMMAND_CODE_API_KEY` in the environment.
 */
import fs from 'node:fs';
import path from 'node:path';
import { read } from '../lib/adapters/command-code.js';
import { createCalendar } from '../lib/windows.js';

const args = process.argv.slice(2);
const keyEnv = args.find((arg) => arg.startsWith('--key-env='))?.slice('--key-env='.length);
const timeZone = args.find((arg) => arg.startsWith('--tz='))?.slice('--tz='.length) ?? 'America/Sao_Paulo';

const key = credential();
if (key === undefined) {
  console.error('credencial ausente: exporte COMMAND_CODE_API_KEY ou passe --key-env=<NOME>');
  process.exit(2);
}

const calendar = createCalendar(timeZone);
const sinceToday = new Date(calendar.startOfDay(Date.now())).toISOString();

try {
  const view = await read({ apiKey: key, sinceToday });
  console.log(
    JSON.stringify(
      {
        plan: view.plan,
        period: view.period,
        windows: view.windows,
        credits: view.credits,
        today: view.today,
        periodTotals: view.periodTotals,
      },
      null,
      2,
    ),
  );
} catch (error) {
  console.error(`${error?.name ?? 'Error'}: ${error?.message ?? error}`);
  process.exit(1);
}

function credential() {
  if (keyEnv !== undefined) {
    const value = process.env[keyEnv];
    return typeof value === 'string' && value.length > 0 ? value : undefined;
  }
  const fromEnv = process.env.COMMAND_CODE_API_KEY;
  if (typeof fromEnv === 'string' && fromEnv.length > 0) return fromEnv;
  try {
    const home = process.env.DSH_HOME ?? path.join(process.env.HOME ?? '/root', '.dsh');
    const text = fs.readFileSync(path.join(home, '.credentials.yaml'), 'utf8');
    const refs = [...text.matchAll(/^\s{2}([A-Z][A-Z0-9_]*):\s*(\S+)\s*$/gm)];
    const match =
      refs.find(([, name]) => /COMMAND_?CODE/i.test(name)) ??
      refs.find(([, name]) => /COMMAND/i.test(name));
    return match === undefined ? undefined : match[2].replace(/^['"]|['"]$/g, '');
  } catch {
    return undefined;
  }
}

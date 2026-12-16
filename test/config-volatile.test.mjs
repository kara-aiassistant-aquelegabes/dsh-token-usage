import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const source = fs.readFileSync(new URL('../lib/config.js', import.meta.url), 'utf8');

/**
 * The bundle settings page writes these fields through the DSH configForms
 * service, which only exposes fields behind a volatile schema node. Keep this
 * source-level check independent of the peer package so the offline suite runs
 * without installing @deepseek-ai/schemastery.
 */
const volatileBlocks = [
  ['timeZone', /timeZone:\s*z\s*\n(?:.*\n)*?\s*\.volatile\(\)/],
  ['refreshSeconds', /refreshSeconds:\s*z\s*\n(?:.*\n)*?\s*\.volatile\(\)/],
  ['remote.enabled', /enabled:\s*z\.boolean\(\)[^\n]*\.volatile\(\)/],
  ['remote.timeoutMs', /timeoutMs:\s*z\.number\(\)[^\n]*\.volatile\(\)/],
  ['remote.cacheSeconds', /cacheSeconds:\s*z\.number\(\)[^\n]*\.volatile\(\)/],
  ['remote.creditsHistory', /creditsHistory:\s*z\s*\n(?:.*\n)*?\s*\.volatile\(\)/],
  ['remote.cyclesKept', /cyclesKept:\s*z\s*\n(?:.*\n)*?\s*\.volatile\(\)/],
  ['panels.windows', /windows:\s*z\.boolean\(\)[^\n]*\.volatile\(\)/],
  ['panels.periods', /periods:\s*z\.boolean\(\)[^\n]*\.volatile\(\)/],
  ['panels.purchased', /purchased:\s*z\.boolean\(\)[^\n]*\.volatile\(\)/],
  ['panels.moat', /moat:\s*z\.boolean\(\)[^\n]*\.volatile\(\)/],
  ['panels.reconciliation', /reconciliation:\s*z\.boolean\(\)[^\n]*\.volatile\(\)/],
  ['panels.daily', /daily:\s*z\.boolean\(\)[^\n]*\.volatile\(\)/],
  ['panels.models', /models:\s*z\.boolean\(\)[^\n]*\.volatile\(\)/],
  ['panels.cycles', /cycles:\s*z\.boolean\(\)[^\n]*\.volatile\(\)/],
];

test('settings page fields are volatile in the Host Config schema', () => {
  for (const [name, pattern] of volatileBlocks) {
    assert.match(source, pattern, `${name} must be volatile so configForms exposes it`);
  }
  assert.equal((source.match(/\.volatile\(\)/g) ?? []).length, volatileBlocks.length);
});

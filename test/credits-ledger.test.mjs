import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createCreditsLedger } from '../lib/credits-ledger.js';

const NOW = Date.UTC(2026, 11, 9, 15, 0);

function scratch() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'token-usage-credits-'));
  return path.join(dir, 'credits.json');
}

const reading = (overrides = {}) => ({
  accountId: 'command-code',
  period: { start: '2026-11-17T19:19:16.000Z', end: '2026-12-17T19:19:16.000Z', planId: 'individual-goat' },
  credits: { monthlyRemaining: 18.7015620923, purchasedRemaining: 8.3902802348, freeRemaining: 0, monthlyCap: 70 },
  spend: { monthly: 51.3191738117, purchased: 1.617, free: 0 },
  now: NOW,
  ...overrides,
});

test('a reading becomes one entry for the cycle', () => {
  const ledger = createCreditsLedger({ file: scratch(), saveDelayMs: 1 });
  const entry = ledger.observe(reading());
  assert.equal(entry.accountId, 'command-code');
  assert.equal(entry.start, '2026-11-17T19:19:16.000Z');
  assert.equal(entry.planId, 'individual-goat');
  assert.equal(entry.monthlyCap, 70);
  assert.equal(entry.balances.purchasedRemaining, 8.39028);
  assert.equal(ledger.all().length, 1);
});

test('a second reading in the same cycle updates instead of duplicating', () => {
  const ledger = createCreditsLedger({ file: scratch(), saveDelayMs: 1 });
  ledger.observe(reading());
  ledger.observe(reading({ credits: { monthlyRemaining: 18.1, purchasedRemaining: 8.39, freeRemaining: 0, monthlyCap: 70 } }));
  assert.equal(ledger.all().length, 1);
  assert.equal(ledger.cyclesOf('command-code')[0].balances.monthlyRemaining, 18.1);
});

test('an identical reading does not rewrite the entry', () => {
  const ledger = createCreditsLedger({ file: scratch(), saveDelayMs: 1 });
  const first = ledger.observe(reading());
  const second = ledger.observe(reading({ now: NOW + 60_000 }));
  assert.equal(first.observedAt, second.observedAt, 'the observation time is not refreshed by a no-op');
});

test('a new cycle becomes a new entry and both stay', () => {
  const ledger = createCreditsLedger({ file: scratch(), saveDelayMs: 1 });
  ledger.observe(reading());
  ledger.observe(
    reading({ period: { start: '2026-12-17T19:19:16.000Z', end: '2027-01-17T19:19:16.000Z', planId: 'individual-goat' } }),
  );
  const cycles = ledger.cyclesOf('command-code');
  assert.equal(cycles.length, 2);
  assert.equal(cycles[0].start, '2026-12-17T19:19:16.000Z', 'newest first');
});

test('retention keeps the newest cycles per account', () => {
  const ledger = createCreditsLedger({ file: scratch(), keep: 2, saveDelayMs: 1 });
  for (const month of [10, 11, 12]) {
    ledger.observe(
      reading({
        accountId: 'cc',
        period: { start: `2026-${month}-01T00:00:00.000Z`, end: `2026-${month + 1}-01T00:00:00.000Z`, planId: 'p' },
      }),
    );
  }
  assert.equal(ledger.all().length, 2);
  assert.equal(ledger.cyclesOf('cc')[0].start, '2026-12-01T00:00:00.000Z');
});

test('two accounts never share an entry', () => {
  const ledger = createCreditsLedger({ file: scratch(), saveDelayMs: 1 });
  ledger.observe(reading());
  ledger.observe(reading({ accountId: 'other' }));
  assert.equal(ledger.all().length, 2);
  assert.equal(ledger.cyclesOf('command-code').length, 1);
  assert.equal(ledger.cyclesOf('other').length, 1);
});

test('a reading without a cycle start is discarded', () => {
  const ledger = createCreditsLedger({ file: scratch(), saveDelayMs: 1 });
  assert.equal(ledger.observe(reading({ period: {} })), null);
  assert.equal(ledger.all().length, 0);
});

test('the file round trips through disk', () => {
  const file = scratch();
  const writer = createCreditsLedger({ file, saveDelayMs: 1 });
  writer.observe(reading());
  writer.saveNow();
  const reader = createCreditsLedger({ file, saveDelayMs: 1 });
  reader.load();
  assert.equal(reader.all().length, 1);
  assert.equal(reader.cyclesOf('command-code')[0].start, '2026-11-17T19:19:16.000Z');
});

test('a corrupt file starts over instead of throwing', () => {
  const file = scratch();
  fs.writeFileSync(file, '{not json');
  const ledger = createCreditsLedger({ file, saveDelayMs: 1 });
  assert.equal(ledger.load(), false);
  assert.equal(ledger.all().length, 0);
});

test('a file from another version is discarded', () => {
  const file = scratch();
  fs.writeFileSync(file, JSON.stringify({ version: 99, cycles: [{ accountId: 'a', start: 'x' }] }));
  const ledger = createCreditsLedger({ file, saveDelayMs: 1 });
  assert.equal(ledger.load(), false);
  assert.equal(ledger.all().length, 0);
});

test('the file holds aggregate numbers only', () => {
  const file = scratch();
  const ledger = createCreditsLedger({ file, saveDelayMs: 1 });
  ledger.observe(reading());
  ledger.saveNow();
  const text = fs.readFileSync(file, 'utf8');
  assert.ok(!/api[_-]?key|bearer|@/i.test(text), 'no credential and no e-mail');
  assert.ok(text.includes('"purchasedRemaining":8.39028'));
});

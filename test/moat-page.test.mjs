import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseMoatPage, MOAT_URL } from '../scripts/lib/moat-page.mjs';

const PAGE = fs.readFileSync(new URL('./fixtures/moat-page.html', import.meta.url), 'utf8');

test('the parser finds every row the page renders', () => {
  const rows = parseMoatPage(PAGE);
  assert.equal(rows.length, 6, 'the page lists six members-only models');
  assert.equal(rows.filter((row) => row.slug === 'kimi-k3').length, 1);
});

test('member and list prices are read by class, not by position', () => {
  const rows = parseMoatPage(PAGE);
  const kimi = rows.find((row) => row.slug === 'kimi-k3');
  assert.ok(kimi, 'Kimi K3 is on the list');
  assert.deepEqual(kimi.member, { input: 1.8, output: 9, cacheRead: 0.18 });
  assert.deepEqual(kimi.list, { input: 3, output: 15, cacheRead: 0.3 });
  assert.equal(kimi.savePercent, 40);
  assert.equal(kimi.label, 'Moonshot AI: Kimi K3');
});

test('the discount badge matches the prices it sits next to', () => {
  for (const row of parseMoatPage(PAGE)) {
    const computed = Math.round((1 - row.member.input / row.list.input) * 100);
    assert.equal(row.savePercent, computed, `${row.slug}: badge and prices disagree`);
  }
});

test('the off-peak band survives the round trip', () => {
  const deepseek = parseMoatPage(PAGE).find((row) => row.slug === 'deepseek-v4-1-flash');
  assert.equal(deepseek.band, 'offPeak');
  assert.deepEqual(deepseek.member, { input: 0.06, output: 0.24, cacheRead: 0.0012 });
});

test('a row with an incomplete price block is dropped instead of guessed', () => {
  // The first struck-out $0.30 sits in Ling 3.1 Flash 1019. Only the old and new
  // text differ, and the old text is exactly what the page emits.
  const row = /<a\b[^>]*data-moat-row="ling-3-1-flash-1019"[\s\S]*?<\/a>/.exec(PAGE);
  assert.ok(row, 'the fixture still carries the row this test edits');
  const withoutPrice = row[0].replace('<p class="text-[12px] text-[var(--mp-sep)] line-through">$0.30</p>', '');
  assert.notEqual(withoutPrice, row[0], 'the edit removed a price element');
  const broken = PAGE.replace(row[0], withoutPrice);
  const rows = parseMoatPage(broken);
  assert.equal(rows.length, 5, 'the incomplete row is not published');
  assert.equal(rows.find((item) => item.slug === 'ling-3-1-flash-1019'), undefined);
});

test('the parser never throws on markup that is not the page', () => {
  for (const input of ['', '<html></html>', null, undefined, 42]) {
    assert.deepEqual(parseMoatPage(input), []);
  }
});

test('the page has a stable public address', () => {
  assert.equal(MOAT_URL, 'https://commandcode.ai/moat');
});

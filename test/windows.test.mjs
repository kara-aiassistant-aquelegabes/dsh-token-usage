import test from 'node:test';
import assert from 'node:assert/strict';
import { createCalendar, rollingWindow } from '../lib/windows.js';

const SP = createCalendar('America/Sao_Paulo');

test('local day starts at 03:00 UTC in Sao Paulo', () => {
  const instant = Date.UTC(2026, 10, 27, 16, 20);
  const start = SP.startOfDay(instant);
  assert.equal(new Date(start).toISOString(), '2026-11-27T03:00:00.000Z');
});

test('a late local evening still belongs to the local day', () => {
  const instant = Date.UTC(2026, 10, 28, 2, 30); // 23:30 on the 27th in Sao Paulo
  assert.equal(SP.dateKey(instant), '2026-11-27');
  assert.equal(new Date(SP.startOfDay(instant)).toISOString(), '2026-11-27T03:00:00.000Z');
});

test('week starts on Monday', () => {
  const sunday = Date.UTC(2026, 10, 29, 15, 0);
  assert.equal(SP.dateKey(SP.startOfWeek(sunday)), '2026-11-23');
  assert.equal(SP.dateKey(SP.startOfWeek(Date.UTC(2026, 10, 23, 15, 0))), '2026-11-23');
});

test('month and cycle boundaries', () => {
  const now = Date.UTC(2026, 10, 27, 16, 0);
  assert.equal(new Date(SP.startOfMonth(now)).toISOString(), '2026-11-01T03:00:00.000Z');
  const start = SP.cycleStart(now, 17);
  assert.equal(new Date(start).toISOString(), '2026-11-17T03:00:00.000Z');
  const end = SP.cycleEnd(start, 17);
  assert.equal(new Date(end).toISOString(), '2026-12-17T03:00:00.000Z');
});

test('cycle start before the configured day falls back to the previous month', () => {
  const now = Date.UTC(2026, 10, 10, 16, 0);
  const start = SP.cycleStart(now, 17);
  assert.equal(new Date(start).toISOString(), '2026-10-17T03:00:00.000Z');
});

test('rolling window opens at the first request and resets at the end', () => {
  const base = Date.UTC(2026, 10, 23, 10, 0);
  const rows = [
    { at: base, usd: 1 },
    { at: base + 30 * 60_000, usd: 2 },
  ];
  const window = rollingWindow(rows, base + 60 * 60_000, 5 * 3_600_000);
  assert.equal(window.active, true);
  assert.equal(window.usedUsd, 3);
  assert.equal(window.resetsAt, base + 5 * 3_600_000);
});

test('a request after the reset opens a new window', () => {
  const base = Date.UTC(2026, 10, 23, 10, 0);
  const rows = [
    { at: base, usd: 1 },
    { at: base + 6 * 3_600_000, usd: 4 },
  ];
  const window = rollingWindow(rows, base + 7 * 3_600_000, 5 * 3_600_000);
  assert.equal(window.usedUsd, 4);
  assert.equal(window.resetsAt, base + 11 * 3_600_000);
});

test('an expired window with no new request reads as empty', () => {
  const base = Date.UTC(2026, 10, 23, 10, 0);
  const window = rollingWindow([{ at: base, usd: 9 }], base + 6 * 3_600_000, 5 * 3_600_000);
  assert.equal(window.active, false);
  assert.equal(window.usedUsd, 0);
  assert.equal(window.resetsAt, null);
});

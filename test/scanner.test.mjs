import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createScanner, rowsOf, inheritedBoundary } from '../lib/scanner.js';
import { createStore } from '../lib/store.js';

function tempFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'token-usage-scan-'));
  return path.join(dir, 'index.json');
}

const message = (seq, at, id, model = 'deepseek/deepseek-v4.1-flash') => ({
  type: 'assistant/message',
  seq,
  time: at,
  data: {
    usage: { inputTokens: 10, outputTokens: 5, cacheReadTokens: 2, totalTokens: 17 },
    message: { id, role: 'assistant', content: [], source: { kind: 'model', provider: 'command-code-goat', model } },
  },
});

function fakePersistence(sessions) {
  const opened = [];
  return {
    opened,
    async list() {
      return sessions.map((session) => ({
        header: session.header,
        eventCount: session.events.length,
        sizeBytes: session.events.length * 100,
        formatStatus: 'current',
      }));
    },
    async open(id) {
      opened.push(id);
      const session = sessions.find((item) => item.header.id === id);
      return {
        inheritedEventCount: session.inherited ?? 0,
        async read() {
          return { events: session.events };
        },
        async close() {},
      };
    },
  };
}

test('rowsOf skips inherited events', () => {
  const events = [
    message(1, 100, 'm1'),
    message(2, 200, 'm2'),
    message(3, 300, 'm3'),
  ];
  const rows = rowsOf('s', events, 3);
  assert.deepEqual(rows.map((row) => row.id), ['m3']);
});

test('the seed boundary also covers an older format marker', () => {
  const events = [
    message(1, 100, 'm1'),
    { type: 'session/end-seed', seq: 2, time: 200, data: { inherited: true } },
    message(3, 300, 'm3'),
  ];
  assert.equal(inheritedBoundary(events, 0), 2);
  assert.deepEqual(rowsOf('s', events, inheritedBoundary(events, 0)).map((row) => row.id), ['m3']);
});

test('a normal end-seed marker does not hide usage', () => {
  const events = [
    message(1, 100, 'm1'),
    { type: 'session/end-seed', seq: 2, time: 200, data: {} },
    message(3, 300, 'm3'),
  ];
  assert.equal(inheritedBoundary(events, 0), 0);
});

test('rowsOf ignores events without usage or source', () => {
  const events = [
    message(1, 100, 'm1'),
    { type: 'assistant/message', seq: 2, time: 200, data: { usage: { inputTokens: 1, outputTokens: 1 }, message: { id: 'm2', content: [] } } },
    { type: 'tool/call', seq: 3, time: 300, data: {} },
  ];
  assert.deepEqual(rowsOf('s', events, 0).map((row) => row.id), ['m1']);
});

test('a scan reads every changed session and skips unchanged ones', async () => {
  const sessions = [
    { header: { id: 'a' }, events: [message(1, 1000, 'a1')] },
    { header: { id: 'b' }, inherited: 2, events: [message(1, 900, 'b0'), message(2, 1100, 'b1')] },
  ];
  const persistence = fakePersistence(sessions);
  const store = createStore({ file: tempFile() });
  const scanner = createScanner({ persistence, store });

  const first = await scanner.run();
  assert.equal(first.state, 'ready');
  assert.equal(store.stats().messages, 2, 'the inherited message is not counted');

  persistence.opened.length = 0;
  await scanner.run();
  assert.deepEqual(persistence.opened, [], 'unchanged logs are not reopened');

  sessions[0].events.push(message(2, 1200, 'a2'));
  await scanner.run();
  assert.deepEqual(persistence.opened, ['a']);
  assert.equal(store.stats().messages, 3);
});

test('a session that fails to open is counted and skipped', async () => {
  const persistence = {
    async list() {
      return [{ header: { id: 'broken' }, eventCount: 1, sizeBytes: 1 }];
    },
    async open() {
      throw new Error('corrupt log');
    },
  };
  const store = createStore({ file: tempFile() });
  const scanner = createScanner({ persistence, store });
  const state = await scanner.run();
  assert.equal(state.errors, 1);
  assert.equal(store.stats().messages, 0);
});

test('the query fallback handles a format migration', async () => {
  const persistence = {
    async list() {
      return [{ header: { id: 'old' }, eventCount: 2, sizeBytes: 9, formatStatus: 'migration-required' }];
    },
    async open() {
      throw new Error('old format');
    },
  };
  const query = {
    async readSession() {
      return { events: [message(1, 1000, 'x1')], inheritedEventCount: 0 };
    },
  };
  const store = createStore({ file: tempFile() });
  const scanner = createScanner({ persistence, query, store });
  const state = await scanner.run();
  assert.equal(state.errors, 0);
  assert.equal(store.stats().messages, 1);
});

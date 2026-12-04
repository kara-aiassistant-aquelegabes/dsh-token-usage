import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createStore } from '../lib/store.js';

function tempFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'token-usage-store-'));
  return path.join(dir, 'index.json');
}

const row = (id, sessionId, seq, at = 1000) => ({
  id,
  sessionId,
  seq,
  at,
  provider: 'command-code-goat',
  model: 'deepseek/deepseek-v4.1-flash',
  input: 10,
  output: 5,
  cacheRead: 0,
  cacheWrite: 0,
  reasoning: 0,
});

test('replacing a session swaps its rows and keeps the rest', () => {
  const store = createStore({ file: tempFile() });
  store.replaceSession('a', { eventCount: 2, sizeBytes: 10 }, [row('a1', 'a', 1), row('a2', 'a', 2)], 2);
  store.replaceSession('b', { eventCount: 1, sizeBytes: 10 }, [row('b1', 'b', 1)], 1);
  assert.equal(store.stats().messages, 3);

  store.replaceSession('a', { eventCount: 4, sizeBytes: 20 }, [row('a1', 'a', 1), row('a2', 'a', 2), row('a3', 'a', 3), row('a4', 'a', 4)], 4);
  assert.equal(store.stats().messages, 5);
  assert.equal(store.allRows().filter((item) => item.sessionId === 'a').length, 4);
});

test('live rows that arrived during the read survive the replacement', () => {
  const store = createStore({ file: tempFile() });
  store.replaceSession('a', { eventCount: 2, sizeBytes: 10 }, [row('a1', 'a', 1), row('a2', 'a', 2)], 2);
  store.upsertLive(row('a3', 'a', 3));
  assert.equal(store.stats().messages, 3);

  // The read returns up to seq 2, so the live seq 3 row must be kept.
  store.replaceSession('a', { eventCount: 3, sizeBytes: 15 }, [row('a1', 'a', 1), row('a2', 'a', 2)], 2);
  const rows = store.allRows().filter((item) => item.sessionId === 'a');
  assert.deepEqual(rows.map((item) => item.seq), [1, 2, 3]);
});

test('a message id is counted once even when it appears in two sessions', () => {
  const store = createStore({ file: tempFile() });
  store.replaceSession('parent', { eventCount: 1, sizeBytes: 5 }, [row('shared', 'parent', 1)], 1);
  store.replaceSession('child', { eventCount: 1, sizeBytes: 5 }, [row('shared', 'child', 1)], 1);
  assert.equal(store.stats().messages, 1);
});

test('upserting the same live row twice does not duplicate it', () => {
  const store = createStore({ file: tempFile() });
  store.upsertLive(row('a1', 'a', 1));
  store.upsertLive(row('a1', 'a', 1));
  assert.equal(store.stats().messages, 1);
});

test('an index round-trips through disk', () => {
  const file = tempFile();
  const first = createStore({ file });
  first.replaceSession('a', { eventCount: 1, sizeBytes: 5 }, [row('a1', 'a', 1)], 1);
  first.markScanned(123);
  first.saveNow();

  const second = createStore({ file });
  assert.equal(second.load(), true);
  assert.equal(second.stats().messages, 1);
  assert.equal(second.scannedAt, 123);
});

test('a corrupt index is rejected instead of crashing', () => {
  const file = tempFile();
  fs.writeFileSync(file, '{ not json');
  const store = createStore({ file });
  assert.equal(store.load(), false);
  assert.equal(store.stats().messages, 0);
});

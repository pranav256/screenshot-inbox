import test from 'node:test';
import assert from 'node:assert/strict';
import { formatSize, matches, safeTags, saveWithFeedback } from './library.mjs';

test('searches names, notes, image descriptions, and tags while respecting starred view', () => {
  const item = { name: 'checkout.png', note: 'Button spacing', alt: 'Receipt details', tags: ['ui', 'review'], starred: true };
  assert.equal(matches(item, 'RECEIPT'), true);
  assert.equal(matches(item, 'checkout', true), true);
  assert.equal(matches({ ...item, starred: false }, 'checkout', true), false);
});

test('cleans duplicate and empty tags without changing their order', () => {
  assert.deepEqual(safeTags('#Design, design, , todo '), ['Design', 'design', 'todo']);
});

test('formats file sizes for the library summary', () => {
  assert.equal(formatSize(0), '0 KB');
  assert.equal(formatSize(1_500_000), '1.5 MB');
});

test('reports storage failures and lets callers keep the edit open', async () => {
  const failure = new Error('quota exceeded');
  let reported;
  assert.equal(await saveWithFeedback(() => Promise.resolve(), () => assert.fail('unexpected storage error')), true);
  assert.equal(await saveWithFeedback(() => Promise.reject(failure), (error) => { reported = error; }), false);
  assert.equal(reported, failure);
});

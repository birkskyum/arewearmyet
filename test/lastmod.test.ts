import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lastChanged } from '../scripts/lastmod.ts';

test('a model keeps its day until its content changes', () => {
  const first = lastChanged({}, { a: { wifi: 'works' }, b: { wifi: 'broken' } }, '2026-12-01');
  assert.deepEqual(Object.values(first).map(({ date }) => date), ['2026-12-01', '2026-12-01']);

  const later = lastChanged(first, { a: { wifi: 'works' }, b: { wifi: 'works' }, c: {} }, '2026-12-09');
  assert.equal(later.a.date, '2026-12-01');
  assert.equal(later.b.date, '2026-12-09');
  assert.equal(later.c.date, '2026-12-09');
});

test('a model no longer listed is dropped', () => {
  const first = lastChanged({}, { a: 1, b: 2 }, '2026-12-01');
  assert.deepEqual(Object.keys(lastChanged(first, { a: 1 }, '2026-12-02')), ['a']);
});

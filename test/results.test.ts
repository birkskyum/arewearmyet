import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countText, dateText, olderOrSame, standing, type Result, type State } from '../src/lib/results.ts';

const result = (state: State, more: Partial<Result> = {}): Result => ({ state, how: 'measured', note: null, evidence: null, kernel: '7.3.8-8-omarchy', os: 'Omarchy', created: '2026-12-20T10:00:00Z', run: 'RUN-A', ...more });
const check = (...latest: Result[]) => ({ machines: latest.length, latest });

test("owners' results on Omarchy decide over what is written up", () => {
  assert.deepEqual(standing({ state: 'broken' }, check(result('works'), result('works'))), { state: 'works', from: 'tests', works: 2, of: 2 });
  assert.equal(standing({ state: 'works' }, check(result('broken')))!.state, 'broken');
});

test('computers that disagree make it partly', () => {
  const known = standing(null, check(result('works'), result('broken')))!;
  assert.equal(known.state, 'partial');
  assert.equal(countText(known), 'Works on 1 of 2');
});

test('a part that needs a change made on the computer counts as partly', () => {
  const known = standing(null, check(result('works', { needs: { text: 'A kernel option.', how: 'owner', created: '2026-12-01' } })))!;
  assert.equal(known.state, 'partial');
  assert.equal(countText(known), 'Partly on 1 computer');
});

test('another distro and the device tree\'s author say nothing about Omarchy', () => {
  assert.equal(standing(null, check(result('works', { os: 'Ubuntu 26.10', kernel: '7.4.0' }))), null);
  assert.equal(standing({ state: 'works', basis: 'other-distro' }), null);
  assert.equal(standing({ state: 'works', basis: 'tree-author' }), null);
});

test('a finding from Omarchy counts where nobody has run the test, and a listed part does not', () => {
  assert.deepEqual(standing({ state: 'partial', basis: 'omarchy' }), { state: 'partial', from: 'notes', works: 0, of: 0 });
  assert.equal(standing({ state: 'untested', basis: 'maker-spec' }), null);
});

test('a part one computer lacks is judged by those that have it', () => {
  assert.equal(standing(null, check(result('absent'), result('works')))!.state, 'works');
  assert.equal(standing(null, check(result('absent')))!.state, 'absent');
});

test('dates read as words', () => {
  assert.equal(dateText('2026-10'), 'October 2026');
  assert.equal(dateText('2026-12-07T05:49:38.155Z'), '7 December 2026');
});

test('a fault from before the fix no longer counts, and a newer one does', () => {
  const finding = { state: 'works' as const, fixed_after: '7.3.8-26' };
  const old = result('broken', { kernel: '7.3.8-26-omarchy' });
  assert.deepEqual(standing(finding, check(old)), { state: 'works', from: 'notes', works: 0, of: 0 });
  assert.equal(standing(finding, check(result('broken', { kernel: '7.3.0-79-omarchy' })))!.state, 'works');
  assert.equal(standing(finding, check(result('broken', { kernel: '7.3.8-28-omarchy' }), old))!.state, 'broken');
  assert.equal(standing(finding, check(result('broken', { kernel: '7.4.0-1-omarchy' })))!.state, 'broken');
  assert.deepEqual(standing(finding, check(result('works', { kernel: '7.3.8-8-omarchy' }), old)), { state: 'works', from: 'tests', works: 1, of: 1 });
  assert.equal(standing({ state: 'works' }, check(old))!.state, 'broken');
});

test('a run set aside for a reason does not count', () => {
  const finding = { state: 'works' as const, set_aside: { 'RUN-B': 'It has no encrypted disk.' } };
  assert.equal(standing(finding, check(result('broken', { run: 'RUN-B' }), result('works')))!.state, 'works');
  assert.equal(standing(finding, check(result('broken'), result('works')))!.state, 'partial');
});

test('kernel versions compare by number', () => {
  assert.ok(olderOrSame('7.3.8-9-omarchy', '7.3.8-26'));
  assert.ok(olderOrSame('7.3.8-26', '7.3.8-26-omarchy'));
  assert.ok(olderOrSame('7.3-61', '7.3.0-72'));
  assert.ok(!olderOrSame('7.3.8-41', '7.3.8-26'));
  assert.ok(!olderOrSame('7.4.0-1', '7.3.8-41'));
});

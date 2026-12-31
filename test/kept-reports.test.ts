import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { heldReports, keptReports } from '../scripts/kept-reports.ts';

test('a report whose pull request was closed stays', () => {
  assert.deepEqual(keptReports(['acer/one/aaaa1111', 'acer/one/bbbb2222'], ['acer/one/aaaa1111']), ['acer/one/bbbb2222']);
});

test('a report that moved to its model\'s folder doesn\'t stay in the old one', () => {
  assert.deepEqual(keptReports(['unknown/unknown/aaaa1111', 'acer/one/aaaa1111'], ['acer/one/aaaa1111']), []);
});

test('held reports are the folders with a report.json', () => {
  const dir = mkdtempSync(join(tmpdir(), 'reports-'));
  mkdirSync(join(dir, 'acer/one/aaaa1111/acpi'), { recursive: true });
  writeFileSync(join(dir, 'acer/one/aaaa1111/report.json'), '{}');
  writeFileSync(join(dir, 'README.md'), '');
  assert.deepEqual(heldReports(dir), ['acer/one/aaaa1111']);
  assert.deepEqual(heldReports(join(dir, 'none')), []);
});

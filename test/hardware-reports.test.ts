import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from 'yaml';

test('each model links every hardware report for its folders once', () => {
  const { models } = parse(readFileSync('data/models.yaml', 'utf8'));
  const { acpiDumps } = JSON.parse(readFileSync('data/sources.json', 'utf8'));
  const status = JSON.parse(readFileSync('src/data/status.json', 'utf8'));
  for (const model of models) {
    if (!model.acpi?.some((folder: string) => folder.startsWith('hardware-reports/'))) continue;
    const urls = status.models.find((entry: { id: string }) => entry.id === model.id).upstream.acpiUrls;
    assert.equal(urls.length, new Set(urls).size, model.id);
    // Two submissions for the same Surface Pro can share a folder.
    for (const { folder, url } of acpiDumps) {
      if (model.acpi.includes(folder)) assert.ok(urls.includes(url), model.id + ' is missing ' + url);
    }
  }
});

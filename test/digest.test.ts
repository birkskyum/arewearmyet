// The nightly digest's comparison of owners' reports with the written findings (scripts/digest.ts).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { added, digest, render, discussionsForReview, installerReports, type Findings, type Known, type Owners } from '../scripts/digest.ts';

const known: Known = {
  checks: [{ id: 'wifi', title: 'Wi-Fi' }, { id: 'suspend', title: 'Sleep and wake' }, { id: 'camera', title: 'Webcam' }, { id: 'usb4', title: 'USB4 and Thunderbolt' }, { id: 'speakers', title: 'Speakers' }],
  models: [{ id: 'yoga', vendor: 'Lenovo', name: 'Yoga Slim 7x', generation: 'x1' }, { id: 'omnibook', vendor: 'HP', name: 'OmniBook X 14', generation: 'x1' }],
};
const findings: Findings = {
  families: { x1: { checks: { usb4: { state: 'broken' } } } },
  models: {
    yoga: { checks: { wifi: { state: 'works' }, camera: { state: 'broken' } } },
    // A report from Ubuntu is a lead, and the maker listing a part says nothing of how it does
    omnibook: { checks: { camera: { state: 'works', basis: 'other-distro', where: 'Ubuntu 26.04, kernel 7.4' }, speakers: { state: 'untested', basis: 'maker-spec' } } },
  },
};
// One result a machine, on Omarchy unless `os` says another system
const check = (states: Record<string, number>, extra: object = {}, os = 'Omarchy') => ({
  machines: Object.values(states).reduce((a, b) => a + b, 0),
  states,
  how: {},
  latest: Object.entries(states).flatMap(([state, n]) => Array.from({ length: n }, () => ({ state, note: null, kernel: os === 'Omarchy' ? '7.3.0-72-omarchy' : '7.4.0-generic', os }))),
  ...extra,
});

test('sorts what owners report into a work list', () => {
  const owners: Owners = {
    models: {
      yoga: {
        machines: 3,
        checks: {
          // Written up as working, one owner has it broken
          wifi: check({ works: 2, broken: 1 }),
          // Written up as broken, owners report it fixed
          camera: check({ works: 1 }, { fixed: { machines: 1, from: '7.3.0-59-omarchy', to: '7.3.0-72-omarchy', since: '2026-11-17T10:00:00.000Z' } }),
          // Nothing written up for the model, two machines agree
          speakers: check({ works: 2 }),
          // The chip family's finding says broken and an owner has it working, which is no contradiction
          usb4: check({ works: 1 }),
        },
      },
      omnibook: {
        machines: 1,
        checks: {
          suspend: check({ broken: 1 }, { regressed: { machines: 1, from: '7.3.0-67-omarchy', to: '7.3.0-72-omarchy', since: '2026-11-17T10:00:00.000Z' } }),
          // Works on Ubuntu by the finding, broken for the owner on Omarchy
          camera: check({ broken: 1 }),
          // The maker lists the part and an owner tested it, so it is a first report
          speakers: check({ works: 1 }),
          // A result from another distro is left out altogether
          wifi: check({ broken: 1 }, {}, 'Ubuntu 26.04.1 LTS'),
        },
      },
    },
    unmatched: [{ hardware: { maker: 'Acme', product: 'Unheard Of 14' }, compatible: 'acme,unheard', machines: 1, runs: 2, latest: '2026-11-18T00:00:00.000Z' }],
  };
  const result = digest(owners, findings, known);
  assert.equal(result.machines, 4);
  assert.equal(result.models, 2);
  assert.equal(result.regressions.length, 1);
  assert.match(result.regressions[0], /HP OmniBook X 14.*Sleep and wake.*7\.3\.0-67-omarchy to 7\.3\.0-72-omarchy/);
  assert.equal(result.contradictions.length, 1);
  assert.match(result.contradictions[0], /Wi-Fi\*\* is written up as working, owners report 2 works, 1 broken/);
  assert.equal(result.elsewhere.length, 1);
  assert.match(result.elsewhere[0], /HP OmniBook X 14.*Webcam\*\* works elsewhere \(Ubuntu 26\.04, kernel 7\.4\), and owners on Omarchy report 1 broken/);
  assert.equal(result.fixed.length, 1);
  assert.match(result.fixed[0], /Webcam\*\* returned to working .*7\.3\.0-72-omarchy/);
  assert.equal(result.ready.length, 1);
  assert.match(result.ready[0], /Speakers\*\* works on 2 machines\. `speakers: \{ state: works, checked: \d{4}-\d{2} \}`/);
  // The Yoga's USB4, and the OmniBook's sleep, webcam and speakers, have no finding from Omarchy
  assert.equal(result.first.length, 2);
  assert.match(result.first[1], /sleep and wake \(1 broken\), webcam \(1 broken\), speakers \(1 works\)/);
  assert.ok(!result.first[1].includes('wi-fi'));
  assert.match(result.unmatched[0], /Acme Unheard Of 14, device tree `acme,unheard`, with 2 runs from 1 machine/);

  const body = render(result);
  assert.match(body, /^Owners' reports from 4 machines across 2 models/);
  for (const heading of ['Possible regressions', 'Findings owners contradict', 'Working on retest', 'Working elsewhere, not on Omarchy', 'Ready to write up', 'First reports', "Machines the board doesn't know"]) assert.ok(body.includes(`## ${heading}`), heading);
});

test('says nothing when reports only confirm the findings', () => {
  const owners: Owners = { models: { yoga: { machines: 1, checks: { wifi: check({ works: 1 }) } } }, unmatched: [] };
  assert.equal(render(digest(owners, findings, known)), '');
});

test('tells which items are new since the last digest', () => {
  assert.deepEqual(added('intro\n- a\n- b\n- c\n', 'older intro\n- a\n- c\n'), ['- b']);
});

test('flags open Models discussions not yet linked in data files', () => {
  const all = [
    { number: 30, title: 'ASUS Vivobook 14', url: 'https://github.com/birkskyum/arewearmyet/discussions/30', createdAt: '2026-12-07T01:00:00Z', comments: 1 },
    { number: 31, title: 'Dell Inspiron 14 Plus', url: 'https://github.com/birkskyum/arewearmyet/discussions/31', createdAt: '2026-12-07T02:00:00Z', comments: 0 },
  ];
  const pending = discussionsForReview(all, 'discussion: "https://github.com/birkskyum/arewearmyet/discussions/30"');
  assert.equal(pending.length, 1);
  assert.equal(pending[0].number, 31);

  const owners: Owners = { models: { yoga: { machines: 1, checks: { wifi: check({ works: 1 }) } } }, unmatched: [] };
  const body = render(digest(owners, findings, known, pending));
  assert.match(body, /## Model discussions/);
  assert.match(body, /#31 Dell Inspiron 14 Plus/);
});

test('a same-kernel retest does not imply an upgrade fixed the device', () => {
  const change = { machines: 1, from: '7.3.6-42-omarchy', to: '7.3.6-42-omarchy', since: '2026-12-07' };
  const owners: Owners = { models: { yoga: { machines: 1, checks: {
    wifi: check({ partial: 1 }, { regressed: change }),
    camera: check({ works: 1 }, { fixed: change }),
  } } }, unmatched: [] };
  const result = digest(owners, findings, known);
  assert.match(result.regressions[0], /on the same kernel/);
  assert.match(result.fixed[0], /on the same kernel/);
  assert.doesNotMatch(render(result), /newer kernel|works since/);
});

test('recent activity brings a linked model discussion back for review', () => {
  const url = 'https://github.com/birkskyum/arewearmyet/discussions/';
  const threads = [3, 30, 33].map((number) => ({
    number, title: 'model', url: url + number, createdAt: '2026-01-01', comments: 3,
    updatedAt: number === 33 ? '2026-12-07' : '2026-01-02',
  }));
  const linked = url + '30\n' + url + '33#discussioncomment-12';
  const list = discussionsForReview(threads, linked, Date.parse('2026-12-12'));
  assert.deepEqual(list.map((d) => d.number), [3, 33]);
});

test('installer submissions stay visible even when a previous board used the same folder', () => {
  const repo = 'turbineBMW/omarchy-hardware-reports';
  const reports = [75, 81, 83].map((number) => ({
    repo, url: `https://github.com/${repo}/pull/${number}`, folder: number === 81 ? 'hardware-reports/new' : 'hardware-reports/known',
    pull: { number, state: number === 75 ? 'closed' : 'open' },
  }));
  const lines = installerReports(reports, [{ acpi: ['hardware-reports/known'] }]);
  assert.equal(lines.length, 2);
  assert.match(lines[0], /#81 new.*no model links/);
  assert.match(lines[1], /#83 known/);
  assert.doesNotMatch(lines[1], /no model links/);
});

test('working results with a modified setup need review before changing stock findings', () => {
  const modified = { state: 'works', kernel: '7.3.6-20-omarchy', note: null, setup: { modules: ['hm1092'] } };
  const result = digest({ models: { yoga: { machines: 2, checks: {
    camera: check({ works: 1 }, { latest: [modified] }),
    speakers: check({ works: 2 }, { latest: [modified, modified] }),
  } } }, unmatched: [] }, findings, known);
  assert.match(result.contradictions[0], /1 working result uses a modified setup/);
  assert.equal(result.ready.length, 0);
});

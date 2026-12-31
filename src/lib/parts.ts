// The hardware view, which is the checks past booting rolled up into the parts an owner thinks in, per
// model. A part's colour is its state and its fill is the evidence. Solid means seen on Omarchy,
// by hw-test or an owner. Nothing else counts, neither what another distro's users saw nor
// what was found on another model of the same chip.
import { modelChecks, type CheckState, type Subject } from './checks';
import { ownersOf, ownFinding } from './known';
import { overall, resultsNow, standing } from './results';
import type { Tone } from './tones';

export type Part = { id: string; title: string; question: string; checks: string[] };

// The installer and the disk password prompt decide the Bootable cell that stands before the parts
// (scripts/starts.ts). The Qualcomm processors, WebGPU, fans, the fingerprint reader
// and the modem stay on each model's page.
export const PARTS: Part[] = [
  { id: 'screen', title: 'Screen and graphics', question: 'The built-in screen and its brightness, graphics acceleration, and WebGL in the browser.', checks: ['display', 'backlight', 'gpu', 'webgl'] },
  { id: 'input', title: 'Keyboard and touch', question: 'The built-in keyboard, the touchpad, and the touchscreen and pen where the model has them.', checks: ['keyboard', 'touchpad', 'touchscreen'] },
  { id: 'wireless', title: 'Wi-Fi and Bluetooth', question: 'Wi-Fi, its fixed address, and Bluetooth.', checks: ['wifi', 'wifi-address', 'bluetooth'] },
  { id: 'sound', title: 'Sound', question: 'Speakers, built-in microphones and the headphone jack.', checks: ['speakers', 'microphones', 'headphones'] },
  { id: 'ports', title: 'Ports', question: 'USB ports, an external screen, HDMI where present, USB4, and the network socket where the model has one.', checks: ['usb', 'external-display', 'hdmi', 'usb4', 'ethernet'] },
  { id: 'camera', title: 'Camera', question: 'The webcam, in the browser and in video calls.', checks: ['camera'] },
  { id: 'video', title: 'Video decoding', question: 'Hardware video decoding on the video engine or GPU.', checks: ['video-decode'] },
  { id: 'battery', title: 'Battery', question: 'Battery readings and USB-C charging.', checks: ['battery', 'charging'] },
  { id: 'sleep', title: 'Sleep', question: 'Sleep and wake, battery use while asleep, and the lid switch.', checks: ['suspend', 'suspend-drain', 'lid'] },
];

type Level = 'omarchy' | 'elsewhere';
type Seen = { check: string; title: string; state: Exclude<CheckState, 'untested'>; level: Level; how: string };
/** What is known about each check of a model, from the strongest evidence there is for it. */
// A machine as the roll-up needs it. `bootable` is the channel whose image starts a Snapdragon PC
type Machine = Subject & { bootable?: string };

function seen(model: Machine): Map<string, Seen> {
  const out = new Map<string, Seen>();
  const checks = ownersOf(model.id)?.checks ?? {};
  for (const row of modelChecks(model)) {
    const finding = ownFinding(row);
    const known = standing(finding, checks[row.id]);
    if (!known) continue;
    let how: string;
    if (known.from === 'tests') {
      const here = resultsNow(finding, checks[row.id]);
      // The kernel says how current the result is, as a fault seen on an older kernel may be fixed since
      const kernel = here[0].kernel ? `, on ${here[0].kernel.replace(/-omarchy$/, '')}` : '';
      how = (here.length === 1 ? `an owner's test` : `${here.length} owners' tests`) + kernel + (here.some((r) => r.needs && r.state === 'works') ? ', with a change made on the computer' : '');
    } else how = finding!.basis === 'maker-spec' ? `the maker's description` : 'reported on Omarchy' + (finding!.version ? `, on ${finding!.version}` : '');
    out.set(row.id, { check: row.id, title: row.title, state: known.state, level: 'omarchy', how });
  }
  return out;
}

export type PartState = { part: Part; key: string; state: 'works' | 'partial' | 'broken' | 'absent' | 'unknown'; level: Level | null; covered: number; of: number; title: string };

const WORD = { works: 'works', partial: 'partly works', broken: 'is broken', absent: 'is not on this model' } as const;

export function modelParts(model: Machine): PartState[] {
  const known = seen(model);
  const expected = new Set(modelChecks(model).filter((row) => row.expected).map((row) => row.id));
  return PARTS.map((part) => {
    // A part few machines of this kind have counts only once something is known about it
    const checks = part.checks.filter((check) => known.has(check) || expected.has(check));
    const rows = checks.map((check) => known.get(check)).filter((row): row is Seen => Boolean(row));
    const there = rows.filter((row) => row.state !== 'absent');
    const of = checks.length - (rows.length - there.length);
    const lines = (list: Seen[]) => list.map((row) => `${row.title} ${WORD[row.state]} (${row.how})`).join('. ');
    if (there.length === 0) {
      if (rows.length === checks.length) return { part, key: 'absent', state: 'absent', level: null, covered: 0, of: 0, title: 'This model does not have the part.' };
      return { part, key: 'unknown', state: 'unknown', level: null, covered: 0, of, title: 'Nobody has reported on it yet.' };
    }
    const onOmarchy = there.filter((row) => row.level === 'omarchy');
    const level: Level = onOmarchy.length ? 'omarchy' : 'elsewhere';
    const counted = onOmarchy.length ? onOmarchy : there;
    const state = overall(counted.map((row) => row.state));
    const others = there.filter((row) => !counted.includes(row));
    const title = [
      `${counted.length} of ${of} ${of === 1 ? 'check' : 'checks'} ${level === 'omarchy' ? 'seen on Omarchy' : 'known for the chip family, none seen on this model yet'}. ${lines(counted)}.`,
      others.length ? `The chip family has ${lines(others)}.` : '',
    ].filter(Boolean).join(' ');
    return { part, key: `${level}-${state}`, state, level, covered: counted.length, of, title };
  });
}

const LABEL = { works: 'Works', partial: 'Partly', broken: 'Broken' } as const;
const SOLID: Record<string, Tone> = { works: 'good', partial: 'close', broken: 'wanted' };
const OUTLINED: Record<string, Tone> = { works: 'good-seen', partial: 'close-seen', broken: 'wanted-seen' };
// Best first, so what is seen on Omarchy before what is known for the chip family, then what nobody knows
const RANK = ['omarchy-works', 'omarchy-partial', 'omarchy-broken', 'elsewhere-works', 'elsewhere-partial', 'elsewhere-broken', 'absent', 'unknown'];

export const PART_OPTIONS: { key: string; label: string; tone?: Tone }[] = [
  { key: 'omarchy-works', label: 'Works', tone: 'good' },
  { key: 'omarchy-partial', label: 'Partly', tone: 'close' },
  { key: 'omarchy-broken', label: 'Broken', tone: 'wanted' },
  { key: 'absent', label: 'Not on this model' },
  { key: 'unknown', label: 'Not tested' },
];

export type Dot = { tone: 'good' | 'close' | 'wanted' | 'none' | 'absent'; solid: boolean };
type PillCell = { key: string; label: string; tone: Tone; title: string; href?: string; rank: number };
// `muted` greys out a word that only says nothing is known, and `title` explains it on hover
type TextCell = { key: string; text: string; rank: number; title?: string; muted?: boolean };
type DotsCell = { key: string; label: string; dots: Dot[]; title: string; rank: number };

/** The cells of the hardware view for one model, and the row of dots the booting view shows. */
export function partCells(model: Machine): Record<string, PillCell | TextCell | DotsCell> {
  const parts = modelParts(model);
  const cells: Record<string, PillCell | TextCell | DotsCell> = {};
  for (const p of parts) {
    const rank = RANK.indexOf(p.key);
    if (p.state === 'unknown') cells[`part-${p.part.id}`] = { key: p.key, text: 'Not tested', rank, muted: true, title: `${p.title} Running hw-test on the model fills it in.` };
    else if (p.state === 'absent') cells[`part-${p.part.id}`] = { key: p.key, text: '–', rank };
    else {
      const label = LABEL[p.state] + (p.covered < p.of ? ` ${p.covered}/${p.of}` : '');
      cells[`part-${p.part.id}`] = { key: p.key, label, tone: (p.level === 'omarchy' ? SOLID : OUTLINED)[p.state], title: p.title, href: `/models/${model.id}/`, rank };
    }
  }
  const real = parts.filter((p) => p.state !== 'absent');
  const onOmarchy = real.filter((p) => p.level === 'omarchy');
  const working = onOmarchy.filter((p) => p.state === 'works').length;
  const elsewhere = real.filter((p) => p.level === 'elsewhere').length;
  // Models with the most seen on Omarchy first, then those known from elsewhere
  const rank = 1000 - onOmarchy.length * 100 - working * 10 - elsewhere;
  const summary = onOmarchy.length ? `${onOmarchy.length} of ${real.length} parts seen on Omarchy, ${working} working` : elsewhere ? `${elsewhere} of ${real.length} parts known for the chip family, none seen on Omarchy yet` : 'Nothing reported yet';
  cells.seen = { key: onOmarchy.length ? 'some' : elsewhere ? 'elsewhere' : 'none', text: onOmarchy.length ? `${onOmarchy.length} of ${real.length}` : '', rank };
  cells.parts = {
    key: onOmarchy.length ? 'some' : elsewhere ? 'elsewhere' : 'none',
    label: summary,
    dots: parts.map((p) => ({ tone: p.state === 'works' ? 'good' : p.state === 'partial' ? 'close' : p.state === 'broken' ? 'wanted' : p.state === 'absent' ? 'absent' : 'none', solid: p.level === 'omarchy' })),
    title: `${summary}. In the columns' order, ${parts.map((p) => `${p.part.title} ${p.state === 'unknown' ? 'not known' : p.state === 'absent' ? 'not on this model' : (p.level === 'omarchy' ? '' : 'for the chip family ') + LABEL[p.state].toLowerCase()}`).join(', ')}.`,
    rank,
  };
  return cells;
}

/** For the bars above the table, per part, how many models have it seen on Omarchy, known for the chip family, or not at all. */
export function partTotals(models: Machine[]) {
  const all = models.map(modelParts);
  return PARTS.map((part, i) => {
    const states = all.map((parts) => parts[i]).filter((p) => p.state !== 'absent');
    const on = states.filter((p) => p.level === 'omarchy');
    return {
      part,
      models: states.length,
      works: on.filter((p) => p.state === 'works').length,
      partial: on.filter((p) => p.state === 'partial').length,
      broken: on.filter((p) => p.state === 'broken').length,
      elsewhere: states.filter((p) => p.level === 'elsewhere').length,
      unknown: states.filter((p) => p.state === 'unknown').length,
    };
  });
}

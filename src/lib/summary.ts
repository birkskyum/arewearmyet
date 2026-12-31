// What a model page says in a search result, which is whether the model boots, then what works on it and what
// doesn't, in the order people ask about.
import { GENERATION, bootableCell, edgeStarts, fromChecks, googlebookOmarchyCell, nvidiaOmarchyCell, onlyInstallerFails, type Cell, type Model, type NvidiaModel } from './labels';
import { standings, tally } from './known';
import { modelName, modelPages } from './model-pages';
import { dateText } from './results';

/** Search engines cut a description off at about this many characters. */
export const ROOM = 160;

const BOOTS: Record<string, string> = {
  boots: 'boots Linux with Omarchy.',
  should: 'should boot Linux with Omarchy. No owner has confirmed it yet.',
  works: `boots Linux by hand, with files Omarchy doesn't ship yet.`,
  workaround: 'boots Linux with Omarchy after a workaround.',
  problems: `doesn't reach the Omarchy desktop yet.`,
  installer: `runs Linux with Omarchy, but the installer doesn't work on it yet.`,
  pr: 'boots Linux with Omarchy once open pull requests are merged.',
  carry: `can boot Linux, but Omarchy doesn't carry its files yet.`,
  'needs-ids': `doesn't boot Omarchy by itself yet. Its hardware IDs are missing.`,
  'needs-deviceTree': `doesn't boot Linux yet. Nobody has written its device tree.`,
  untested: 'starts a Linux image. Nobody has tried Omarchy on it yet.',
  notyet: `doesn't boot Linux with Omarchy yet.`,
};

// The checks worth a word in a search result, and whether the word takes a plural verb
const PARTS: [check: string, word: string, plural?: true][] = [
  ['wifi', 'Wi-Fi'], ['speakers', 'speakers', true], ['camera', 'camera'], ['suspend', 'sleep'], ['gpu', 'graphics', true], ['external-display', 'external screens', true],
  ['bluetooth', 'Bluetooth'], ['microphones', 'microphones', true], ['video-decode', 'video decoding'], ['keyboard', 'keyboard'], ['touchpad', 'touchpad'], ['usb', 'USB ports', true],
];

export const isNvidia = (model: Model | NvidiaModel): model is NvidiaModel => model.generation === 'n1x' || model.generation === 'gb10';

/** The cell that says whether a model boots, whichever group it is in. */
export const bootCell = (model: Model | NvidiaModel): Cell => (isNvidia(model) ? nvidiaOmarchyCell(model) : model.boot === 'uefi' ? bootableCell(model) : googlebookOmarchyCell(model));

type Report = { state: string; note: string; checked?: string; from?: string; distro?: string; variant?: string };
const reportsOf = (model: Model | NvidiaModel): Report[] => (isNvidia(model) ? [] : model.reports);

/** Whether a model boots, as a key. Where the checks of a running computer say the installer failed, it is the installer that is the problem. */
function bootKey(model: Model | NvidiaModel): string {
  const { key } = bootCell(model);
  return key === 'problems' && !isNvidia(model) && onlyInstallerFails(model) ? 'installer' : key;
}

function starts(model: Model | NvidiaModel): string {
  const key = bootKey(model);
  return isNvidia(model) && key === 'untested' ? `hasn't been tried with Omarchy yet.` : BOOTS[key];
}

type Part = { word: string; plural?: true };
/** "Wi-Fi, camera and sleep", up to `most` of them. With `rest`, the ones left out are counted. */
function listed(parts: Part[], most: number, rest: boolean): { text: string; many: boolean } {
  const words = parts.slice(0, most).map((part) => part.word);
  const left = parts.length - words.length;
  if (rest && left > 0) words.push(`${left} more`);
  const text = words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0];
  return { text: text[0].toUpperCase() + text.slice(1), many: words.length > 1 || Boolean(parts[0].plural) };
}

export function describe(model: Model | NvidiaModel): string {
  const name = modelName(model);
  // A name that already tells two chips apart isn't given one again
  const chip = name.includes('(') ? '' : ` (${GENERATION[model.generation]})`;
  const opening = `${name}${chip} ${starts(model)}`;

  // Only what was seen on this model under Omarchy, as its page says it
  const found = standings(model);
  const having = (state: string): Part[] => PARTS.filter(([check]) => found.get(check)?.state === state).map(([, word, plural]) => ({ word, plural }));
  const [works, partly, broken] = [having('works'), having('partial'), having('broken')];

  // As many parts as there is room for. What doesn't work is never dropped without being counted
  for (let most = PARTS.length; most > 0; most--) {
    const lines = [opening];
    if (works.length) { const { text, many } = listed(works, most, false); lines.push(`${text} ${many ? 'work' : 'works'}.`); }
    if (partly.length) { const { text, many } = listed(partly, Math.min(most, 3), true); lines.push(`${text} partly ${many ? 'work' : 'works'}.`); }
    if (broken.length) { const { text, many } = listed(broken, Math.min(most, 3), true); lines.push(`${text} ${many ? `don't` : `doesn't`} work yet.`); }
    // Nothing written up yet, so where its device tree stands is what there is to say
    if (lines.length === 1 && !isNvidia(model) && model.upstream.firstRelease) lines.push(`Linux ${model.upstream.firstRelease.replace(/^v/, '')} and later have its device tree.`);
    const text = lines.join(' ');
    if (text.length <= ROOM) return text;
  }
  return opening;
}

/** The page's title, without its second half where the name leaves no room for it. */
export function pageTitle(model: Model | NvidiaModel): string {
  const short = `${modelName(model)} – Linux Support`;
  const full = `${short} & Hardware Compatibility`;
  return full.length <= 60 ? full : short;
}

const HEADS: Record<string, string> = {
  boots: 'Boots Linux with Omarchy',
  should: 'Should boot, nobody has confirmed it',
  works: 'Boots Linux by hand',
  workaround: 'Boots with a workaround',
  problems: `Doesn't reach the desktop yet`,
  installer: `Runs Omarchy, but the installer doesn't work`,
  pr: 'Boots once pull requests are merged',
  carry: `Omarchy doesn't carry its files yet`,
  'needs-ids': 'Needs its hardware IDs',
  'needs-deviceTree': 'Needs a device tree',
  untested: 'Nobody has tried Omarchy on it',
  notyet: `Doesn't boot yet`,
};
// Said in place of the cell's own explanation, which is longer and the same on every such model
const SHORT: Record<string, string> = {
  boots: 'The install image starts it by itself.',
  should: 'Omarchy ships its device tree and hardware IDs, so the install image should start it by itself.',
  works: 'An owner booted into Omarchy on it.',
  workaround: 'An owner reached the Omarchy desktop, and it took a workaround.',
  installer: 'An owner has Omarchy running on it, and the install image failed there.',
};

/** The box at the top of a model's page. It says whether the model boots, how much of it was tested, and what to do next. */
export function verdict(model: Model | NvidiaModel) {
  const cell = bootCell(model);
  const key = bootKey(model);
  const nvidia = isNvidia(model);
  const google = !nvidia && model.boot !== 'uefi';
  const installs = nvidia ? key !== 'untested' : !google && edgeStarts(model);
  // What a laptop needs reaches edge first, and the stable image is the one most people would take
  const newer = !nvidia && (model.bootable === 'edge' || model.bootable === 'rc') ? model.bootable : null;
  // A Chromebook's bootloader is another one than a Googlebook's, which the cell's explanation is about
  const chromebook = !nvidia && model.boot === 'depthcharge' && key === 'notyet';
  const text = chromebook ? `Nothing starts on it yet. It needs a Linux image for ChromeOS's bootloader.` : (newer && key === 'boots' ? `The install image from the ${newer} channel starts it by itself. The stable one doesn't have what it needs yet.` : !(nvidia && key === 'should') && SHORT[key]) || cell.meaning;

  // What owners wrote about getting it to start. What was made from a computer's checks says less, so it is shown
  // only where nobody wrote anything, and not where all it says is that the model works
  const written = reportsOf(model).filter((report) => !fromChecks(report));
  const made = reportsOf(model).filter((report) => fromChecks(report) && report.state !== 'works');
  const reports = (written.length ? written : made).map((report) => ({ about: [report.distro, report.variant, report.checked && dateText(report.checked)].filter(Boolean).join(', '), note: report.note }));

  const { works, trouble, machines, newest } = tally(model);
  const tested = !machines
    ? works + trouble || written.length || key !== 'should' || nvidia ? '' : 'Nobody has tested it on Omarchy yet.'
    : newest
      ? `${machines === 1 ? 'One computer has' : `${machines} computers have`} been tested with hw-test, most recently on ${dateText(newest.created)}${newest.kernel ? ` with kernel ${newest.kernel.replace(/-omarchy$/, '')}` : ''}.`
      : `${machines === 1 ? 'One computer has' : `${machines} computers have`} been tested with hw-test on another distro, which says little about Omarchy.`;
  const doing = `${works} ${works === 1 ? 'part works' : 'parts work'}`;
  const parts = works && trouble ? `${doing}, and ${trouble} ${trouble === 1 ? `doesn't` : `don't`} fully.` : works ? `${doing}.` : trouble ? `${trouble} ${trouble === 1 ? `part doesn't` : `parts don't`} fully work.` : '';

  const guide = !nvidia && model.discussion ? model.discussion : '/docs/help/';
  const actions = key === 'installer' || key === 'problems'
    ? [{ label: 'Help it get there', href: guide }, { label: 'Test yours', href: '/docs/hw-test/' }]
    : installs
    ? [{ label: 'Install it', href: '/docs/install/' }, { label: machines ? 'Test yours' : 'Be the first to test it', href: '/docs/hw-test/' }]
    : [{ label: 'Help it get there', href: guide }];
  return { head: HEADS[key], tone: cell.tone, text, tested: [tested, parts].filter(Boolean).join(' '), reports, actions };
}

/** Tested models a model nobody has tested is closest to, by the same maker where there are any, on the same chip. */
export function related(model: Model | NvidiaModel) {
  const { works, trouble } = tally(model);
  if (works + trouble) return null;
  const tested = modelPages.filter((other) => other.id !== model.id && other.generation === model.generation && (isNvidia(other) || other.boot === 'uefi') && tally(other).works)
    .map((other) => ({ id: other.id, name: modelName(other), vendor: other.vendor, ...tally(other) }))
    .sort((a, b) => b.machines - a.machines || b.works - a.works || a.name.localeCompare(b.name, 'en'));
  const own = tested.filter((other) => other.vendor === model.vendor);
  const list = (own.length ? own : tested).slice(0, 3);
  return list.length ? { title: `Tested ${own.length ? `${model.vendor} ` : ''}models with the same chip`, list } : null;
}

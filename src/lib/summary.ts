// What a model page says in a search result, which is whether the model boots, then what works on it and what
// doesn't, in the order people ask about.
import { GENERATION, bootableCell, googlebookOmarchyCell, nvidiaOmarchyCell, type Model, type NvidiaModel } from './labels';
import { modelChecks, saysHowItDoes, type CheckState } from './checks';
import { modelName } from './model-pages';

/** Search engines cut a description off at about this many characters. */
export const ROOM = 160;

const BOOTS: Record<string, string> = {
  boots: 'boots Linux with Omarchy.',
  should: 'should boot Linux with Omarchy. No owner has confirmed it yet.',
  works: `boots Linux by hand, with files Omarchy doesn't ship yet.`,
  workaround: 'boots Linux with Omarchy after a workaround.',
  problems: `doesn't reach the Omarchy desktop yet.`,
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

const isNvidia = (model: Model | NvidiaModel): model is NvidiaModel => model.generation === 'n1x' || model.generation === 'gb10';

function starts(model: Model | NvidiaModel): string {
  if (isNvidia(model)) {
    const { key } = nvidiaOmarchyCell(model);
    return key === 'untested' ? `hasn't been tried with Omarchy yet.` : BOOTS[key];
  }
  return BOOTS[(model.boot === 'uefi' ? bootableCell(model) : googlebookOmarchyCell(model)).key];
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

  // Only what was seen on this model under Omarchy. What holds for its chip family is on the page
  const found = new Map(modelChecks(model).filter((row) => row.from === 'model' && saysHowItDoes(row.finding!)).map((row) => [row.id, row.finding!.state]));
  const having = (state: CheckState): Part[] => PARTS.filter(([check]) => found.get(check) === state).map(([, word, plural]) => ({ word, plural }));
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

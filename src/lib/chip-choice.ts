// The chip chosen with the buttons under each section's heading (ChipPills.tsx). The islands load this module once, so
// they share its signal. A section's bars count its chosen chip, its families that hold other chips hide (index.astro's
// rules on data-progress), and its table of two chips follows. The first buttons to load read
// the address
import { createEffect, createSignal } from 'solid-js';
import { PROGRESS_GROUPS, PROGRESS_PARAM, type Section } from './chips';

const [choices, setChoices] = createSignal<Partial<Record<Section, string>>>({});
const chosenChip = (section: Section) => choices()[section] ?? 'all';

// An island can load after another has read the address, so each starts on 'all', as the built page does, and takes the
// chosen chip once it is drawn
export function useChosenChip(section: Section) {
  const [chip, setChip] = createSignal('all');
  createEffect(() => setChip(chosenChip(section)));
  return chip;
}

const chosen = () => PROGRESS_GROUPS.filter((group) => chosenChip(group.section) === group.key).map((group) => group.key);
const mark = () => {
  if (chosen().length) document.documentElement.dataset.progress = chosen().join(' ');
  else delete document.documentElement.dataset.progress;
};

export function chooseChip(section: Section, key: string) {
  setChoices({ ...choices(), [section]: key });
  mark();
  // The commas between two sections' chips stay readable
  const params = new URLSearchParams(location.search);
  params.delete(PROGRESS_PARAM);
  const search = [params.toString(), chosen().length ? `${PROGRESS_PARAM}=${chosen().join(',')}` : ''].filter(Boolean).join('&');
  history.replaceState(null, '', `${location.pathname}${search ? `?${search}` : ''}${location.hash}`);
}

// The address can name one chip per section (progress=x2,n1x). The first section's buttons to load read it for all of them
let read = false;
export function readChoices() {
  if (read) return;
  read = true;
  const asked = (new URLSearchParams(location.search).get(PROGRESS_PARAM) ?? '').split(',');
  setChoices(Object.fromEntries(PROGRESS_GROUPS.filter((group) => asked.includes(group.key)).map((group) => [group.section, group.key])));
  mark();
}

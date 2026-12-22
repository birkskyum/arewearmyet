// How a part does on a model, worked out from owners' hw-test results and what is written up in data/findings.yaml.
// The home page, the model pages and the descriptions all ask here, so they can't disagree. Kept free of the data
// files, since the browser runs it again on the newest results.
import type { Finding } from './checks';

export type State = 'works' | 'partial' | 'broken' | 'untested' | 'absent';
// The change made on a computer that a part works because of, as its owner or their agent said it
export type Need = { text: string; how: string; proved?: boolean; created: string };
// What a computer ran that Omarchy didn't install, which its results are read against
export type Setup = {
  kernel?: string; rebuilt?: string[]; modules?: string[]; options?: string[]; packages?: string[];
  moduleOptions?: string[]; blocked?: string[]; loaded?: string[]; rules?: string[]; files?: string[]; altered?: string[]; sound?: string[];
  testTree?: boolean; live?: boolean; note?: string;
};
export type Result = { state: State; how: string; note: string | null; evidence: string | null; kernel: string | null; os?: string | null; created: string; run: string; setup?: Setup; needs?: Need };
export type Change = { machines: number; from: string | null; to: string | null; since: string };
/** Every computer's newest result for one check, newest first. */
export type OwnerCheck = { machines: number; latest: Result[]; regressed?: Change; fixed?: Change };
export type Owners = { machines: number; checks: Record<string, OwnerCheck> };

/** A finding from another distro or from the device tree's author is a lead, not the model's status on Omarchy. */
export const fromElsewhere = (finding: Finding): boolean => finding.basis === 'other-distro' || finding.basis === 'tree-author';

// A result is from Omarchy when its run says so, or, for results kept before runs said, when the kernel is Omarchy's
const onOmarchy = (result: Result) => (result.os ? /^omarchy/i.test(result.os) : /-omarchy/.test(result.kernel ?? ''));
/** The results that say how a part does on Omarchy. hw-test also runs on other distros, and those say little about it. */
export const resultsHere = (check?: OwnerCheck): Result[] => (check?.latest ?? []).filter((result) => result.state !== 'untested' && onOmarchy(result));

/** One computer's state. A part that works because of a change made there doesn't work on Omarchy as it ships. */
export const stateOf = (result: Result): State => (result.needs && result.state === 'works' ? 'partial' : result.state);

/** Several states as one, which is partly where they disagree. */
export const overall = (states: string[]): 'works' | 'partial' | 'broken' => (states.every((s) => s === 'works') ? 'works' : states.every((s) => s === 'broken') ? 'broken' : 'partial');

export type Standing = { state: Exclude<State, 'untested'>; from: 'tests' | 'notes'; works: number; of: number };

/**
 * How a part does on Omarchy, or null when nobody knows. Owners' results decide, and the model's own finding does
 * where there are none. `finding` is never the chip family's, since what one machine does is no result for another.
 */
export function standing(finding: Finding | null, check?: OwnerCheck): Standing | null {
  const here = resultsHere(check);
  if (here.length) {
    const states = here.map(stateOf).filter((state) => state !== 'absent');
    return { state: states.length ? overall(states) : 'absent', from: 'tests', works: states.filter((state) => state === 'works').length, of: states.length };
  }
  if (!finding || finding.state === 'untested' || fromElsewhere(finding)) return null;
  return { state: finding.state, from: 'notes', works: 0, of: 0 };
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "October 2026" from 2026-10, and "7 December 2026" from a full date. */
export function dateText(date: string): string {
  const [year, month, day] = date.slice(0, 10).split('-');
  return [day && String(Number(day)), MONTHS[Number(month) - 1], year].filter(Boolean).join(' ');
}

/** How many computers a standing rests on, in a few words. */
export function countText({ state, works, of }: Standing): string {
  if (works === of) return of === 1 ? 'Works on 1 computer' : `Works on all ${of}`;
  if (works > 0) return `Works on ${works} of ${of}`;
  const word = state === 'broken' ? 'Broken' : 'Partly';
  return of === 1 ? `${word} on 1 computer` : `${word} on ${of} computers`;
}

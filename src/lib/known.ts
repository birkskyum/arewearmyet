// What is known about a model when the site is built, from data/findings.yaml and the last copy of owners' results
import ownersFile from '../../data/owners.json';
import { modelChecks, type CheckRow, type Finding, type Subject } from './checks';
import { resultsHere, standing, type Owners, type Standing } from './results';

const OWNERS = (ownersFile as unknown as { models: Record<string, Owners> }).models;
export const ownersOf = (id: string): Owners | null => OWNERS[id] ?? null;

/** The finding written for the model itself. The chip family's is on the page about the checks. */
export const ownFinding = (row: CheckRow): Finding | null => (row.from === 'model' ? row.finding : null);

/** Every check of a model that something is known about on Omarchy. */
export function standings(model: Subject): Map<string, Standing> {
  const checks = OWNERS[model.id]?.checks ?? {};
  return new Map(modelChecks(model).flatMap((row) => {
    const known = standing(ownFinding(row), checks[row.id]);
    return known ? [[row.id, known] as const] : [];
  }));
}

/** How many parts work and how many don't fully, how many computers were tested, and the newest result on Omarchy. */
export function tally(model: Subject) {
  const known = [...standings(model).values()];
  const newest = Object.values(OWNERS[model.id]?.checks ?? {}).flatMap(resultsHere).sort((a, b) => b.created.localeCompare(a.created))[0] ?? null;
  return {
    works: known.filter(({ state }) => state === 'works').length,
    trouble: known.filter(({ state }) => state === 'partial' || state === 'broken').length,
    machines: OWNERS[model.id]?.machines ?? 0,
    newest,
  };
}

// Build the same snapshot for the HTML and the interactive tables. Only the computed
// rows and progress bars go to the browser, leaving the raw reports on the server.
import { createHash } from 'node:crypto';
import { googlebookRows, nvidiaRows, snapdragonRows } from './rows';
import { progressModels } from './progress';

const byName = <T extends { vendor: string; name: string }>(a: T, b: T) => a.vendor.localeCompare(b.vendor) || a.name.localeCompare(b.name);
const rows = snapdragonRows().sort(byName);
// The Snapdragon 7c, 8cx, 835 and 850 machines are the Windows on Arm PCs from before Snapdragon X, and Snapdragon C is the entry line beside
// it, so both get their own table and stay out of the totals
const OLDER = ['8cx', '8cx-gen1', '850', '835', '7c'];
const current = rows.filter((row) => row.generation === 'x1' || row.generation === 'x2');
const older = rows.filter((row) => OLDER.includes(row.generation));
const entry = rows.filter((row) => row.generation === 'c');
const googlebooks = googlebookRows().sort(byName);
const chromebooks = googlebookRows('depthcharge').sort(byName);
const nvidia = nvidiaRows().sort((a, b) => a.generation.localeCompare(b.generation) || byName(a, b));

export const board = {
  models: progressModels(),
  tables: { current, older, entry, googlebooks, chromebooks, nvidia },
};
export const boardJson = JSON.stringify(board);
export const version = createHash('sha256').update(boardJson).digest('hex').slice(0, 16);
export const boardUrl = '/data/board-' + version + '.json';

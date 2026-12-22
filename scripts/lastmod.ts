// The day each model's own data last changed, for the sitemap. The build has no git history to ask, so
// `pnpm status` keeps a short hash of what each model has beside the day it was first seen that way.

import { createHash } from 'node:crypto';

export type Dated = Record<string, { hash: string; date: string }>;

const hashOf = (content: unknown) => createHash('sha256').update(JSON.stringify(content) ?? '').digest('hex').slice(0, 12);

/** Every model with the day its content last changed. One whose content is as it was keeps its day. */
export function lastChanged(before: Dated, contents: Record<string, unknown>, today: string): Dated {
  return Object.fromEntries(Object.entries(contents).map(([id, content]) => {
    const hash = hashOf(content);
    return [id, before[id]?.hash === hash ? before[id] : { hash, date: today }];
  }));
}

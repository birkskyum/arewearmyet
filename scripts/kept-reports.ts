// The hardware reports in reports/ whose source no longer has them, because their pull request was closed or they
// were deleted there. They stay here. A report that moved to another model's folder keeps its own ID, so its old
// folder isn't one of them. Reports go by <maker>/<model>/<report>.
import { existsSync, readdirSync } from 'node:fs';

export function heldReports(dir = 'reports'): string[] {
  if (!existsSync(dir)) return [];
  return (readdirSync(dir, { recursive: true }) as string[]).filter((file) => /^[^/]+\/[^/]+\/[^/]+\/report\.json$/.test(file)).map((file) => file.replace(/\/report\.json$/, '')).sort();
}

export function keptReports(held: string[], atSource: string[]): string[] {
  const id = (report: string) => report.split('/')[2];
  const present = new Set(atSource.map(id));
  return held.filter((report) => !present.has(id(report)));
}

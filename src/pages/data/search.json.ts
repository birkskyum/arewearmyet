// Every model on the board, for the search in the bar at the top of each page, with its name, what
// the search matches on, and its page.
import { board } from '../../lib/board.server';

export function GET() {
  const models = Object.values(board.tables).flat()
    .map((row) => ({ name: `${row.vendor} ${row.name}`, about: row.subtitle, href: row.href, text: row.search, series: row.prefixes }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return new Response(JSON.stringify(models), { headers: { 'Content-Type': 'application/json' } });
}

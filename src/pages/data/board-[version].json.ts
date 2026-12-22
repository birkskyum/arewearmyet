import { boardJson, version } from '../../lib/board.server';

export function getStaticPaths() {
  return [{ params: { version } }];
}

export function GET() {
  return new Response(boardJson, { headers: { 'Content-Type': 'application/json' } });
}

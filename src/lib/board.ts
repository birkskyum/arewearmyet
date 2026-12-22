// All seven Solid islands wait for one shared, preloaded snapshot before hydrating.
// Use its content hash from the HTML so that a refresh cannot mix builds.
type Board = typeof import('./board.server').board;

async function loadBoard(): Promise<Board> {
  if (import.meta.env.SSR) return (await import('./board.server')).board;
  const link = document.querySelector<HTMLLinkElement>('link[data-board]')!;
  const response = await fetch(link.href);
  if (!response.ok) throw new Error(`Could not load the model data (${response.status})`);
  return response.json();
}

export const board = await loadBoard();

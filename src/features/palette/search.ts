export interface PaletteItem {
  id: string;
  kind: 'ticket' | 'device' | 'action';
  title: string;
  meta: string;
  to: string;
  rank: number;
}

/** Ranks matches: exact number or hostname first, then prefix, then substring. */
export function searchPalette(items: PaletteItem[], query: string, limit = 9): PaletteItem[] {
  const q = query.trim().toLowerCase().replace(/^#/, '');
  if (!q) return items.filter((i) => i.kind === 'action' || i.rank === 0).slice(0, limit);
  const scored: [number, PaletteItem][] = [];
  for (const item of items) {
    const key = item.kind === 'ticket' ? item.id : item.title.toLowerCase();
    const hay = `${item.title} ${item.meta} ${item.id}`.toLowerCase();
    let score = -1;
    if (key === q) score = 0;
    else if (key.startsWith(q)) score = 1;
    else if (hay.split(/\s+/).some((w) => w.startsWith(q))) score = 2;
    else if (hay.includes(q)) score = 3;
    if (score >= 0) scored.push([score * 10 + item.rank, item]);
  }
  return scored
    .sort((a, b) => a[0] - b[0])
    .slice(0, limit)
    .map(([, i]) => i);
}

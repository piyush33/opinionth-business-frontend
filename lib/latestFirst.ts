// Profile lists, newest first. The server sends each item's `actedAt`: when
// the card was made (Created) or when it was liked, saved or reposted. Items
// without it (older servers) fall back to the card number.
export type Acted = { id: number; actedAt?: string | null };

const at = (x: Acted) => (x.actedAt ? Date.parse(x.actedAt) : NaN);

export function latestFirst(a: Acted, b: Acted): number {
  const ta = at(a), tb = at(b);
  if (!Number.isNaN(ta) && !Number.isNaN(tb) && ta !== tb) return tb - ta;
  return b.id - a.id;
}

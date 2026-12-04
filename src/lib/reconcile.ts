/** Pure diff of stored positions vs a venue's own records. Tolerance absorbs float/fractional-contract noise. */
export interface Holding { market_key: string; outcome: string; shares: number; market_title?: string }
export type DiscrepancyKind = "missing_locally" | "missing_on_venue" | "size_mismatch";
export interface Discrepancy { market_key: string; outcome: string; market_title: string; kind: DiscrepancyKind; stored_shares: number; venue_shares: number }

const key = (h: Holding) => `${h.market_key}|${h.outcome.toLowerCase()}`;

export function diffHoldings(stored: Holding[], venue: Holding[], tolerance = 0.01): Discrepancy[] {
  const sum = (list: Holding[]) => {
    const m = new Map<string, Holding>();
    for (const h of list) {
      const k = key(h), cur = m.get(k);
      m.set(k, cur ? { ...cur, shares: cur.shares + Number(h.shares) } : { ...h, shares: Number(h.shares) });
    }
    return m;
  };
  const s = sum(stored), v = sum(venue), out: Discrepancy[] = [];
  for (const k of new Set([...s.keys(), ...v.keys()])) {
    const a = s.get(k), b = v.get(k), base = (a ?? b)!;
    const as = a?.shares ?? 0, bs = b?.shares ?? 0;
    if (Math.abs(as - bs) <= tolerance) continue;
    const kind: DiscrepancyKind = as <= tolerance ? "missing_locally" : bs <= tolerance ? "missing_on_venue" : "size_mismatch";
    out.push({ market_key: base.market_key, outcome: base.outcome, market_title: b?.market_title ?? a?.market_title ?? base.market_key, kind, stored_shares: as, venue_shares: bs });
  }
  return out;
}

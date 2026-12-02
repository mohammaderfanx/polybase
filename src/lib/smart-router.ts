import type { Book, Level } from "./orderbook";
import { noAsks } from "./orderbook";
import type { FeeProfile, Venue } from "./portfolio";

export interface RouteFill { venue: Venue; price: number; shares: number; fees: number }
export interface RoutingResult {
  requested: number; filled: number; unfilled: number; fills: RouteFill[];
  polyShares: number; kalshiShares: number; vwap: number; allInVwap: number;
  fees: number; gas: number; total: number; savings: number | null;
  singleVenue: Venue | null; singleTotal: number | null;
}
const kr: Record<string, number> = { standard: 0.07, maker: 0.0175, none: 0 };
const pr: Record<string, number> = { standard: 0, taker: 0.01, none: 0 };
export function routeOrder(input: {
  poly: Book | null; kalshi: Book | null; side: "YES" | "NO";
  shares: number; maxPrice: number; profile: FeeProfile | null;
}): RoutingResult {
  const { side, profile } = input;
  const requested = Number.isFinite(input.shares) ? Math.max(0, Math.floor(input.shares)) : 0;
  const maxPrice = Number.isFinite(input.maxPrice) ? Math.min(1, Math.max(0, input.maxPrice)) : 0;
  const polyRate = pr[profile?.polymarket_tier ?? "standard"] ?? 0;
  const kalshiRate = kr[profile?.kalshi_fee_tier ?? "standard"] ?? 0.07;
  const gasValue = Number(profile?.custom_gas_offset_usd ?? 0);
  const gasCost = Number.isFinite(gasValue) ? Math.max(0, gasValue) : 0;
  const ladder = (book: Book | null, venue: Venue) => {
    const levels: Level[] = book ? side === "YES" ? book.asks : noAsks(book) : [];
    return levels.filter((l) => Number.isFinite(l.price) && Number.isFinite(l.size) && l.price > 0 && l.price < 1 && l.price <= maxPrice && l.size >= 1)
      .map((l) => ({ venue, price: l.price, size: Math.floor(l.size), unitFee: venue === "Polymarket" ? l.price * polyRate : kalshiRate * l.price * (1 - l.price) }));
  };
  const poly = ladder(input.poly, "Polymarket"), kalshi = ladder(input.kalshi, "Kalshi");
  const calculate = (levels: typeof poly) => {
    let remaining = requested;
    const fills: RouteFill[] = [];
    for (const l of [...levels].sort((a, b) => (a.price + a.unitFee) - (b.price + b.unitFee))) {
      if (!remaining) break;
      const shares = Math.min(remaining, l.size);
      const fees = l.venue === "Kalshi" ? Math.max(0, Math.ceil((l.unitFee * shares - 1e-10) * 100) / 100) : l.unitFee * shares;
      fills.push({ venue: l.venue, price: l.price, shares, fees });
      remaining -= shares;
    }
    const filled = requested - remaining;
    const polyShares = fills.filter((f) => f.venue === "Polymarket").reduce((s, f) => s + f.shares, 0);
    const principal = fills.reduce((s, f) => s + f.price * f.shares, 0);
    const fees = fills.reduce((s, f) => s + f.fees, 0);
    const gas = polyShares ? gasCost : 0;
    return { requested, filled, unfilled: remaining, fills, polyShares, kalshiShares: filled - polyShares, vwap: filled ? principal / filled : 0, allInVwap: filled ? (principal + fees + gas) / filled : 0, fees, gas, total: principal + fees + gas };
  };
  const p = calculate(poly), k = calculate(kalshi), mixed = calculate([...poly, ...kalshi]);
  const best = [mixed, p, k].sort((a, b) => b.filled - a.filled || a.total - b.total)[0] ?? mixed;
  const singles = [{ venue: "Polymarket" as const, result: p }, { venue: "Kalshi" as const, result: k }]
    .filter((s) => s.result.filled === requested && requested > 0).sort((a, b) => a.result.total - b.result.total);
  const single = singles[0];
  return { ...best, savings: single && best.filled === requested ? Math.max(0, single.result.total - best.total) : null, singleVenue: single?.venue ?? null, singleTotal: single?.result.total ?? null };
}

export function routingBlueprint(result: RoutingResult, market: { id: string; name: string; polyToken: string | null; kalshiTicker: string | null }, side: "YES" | "NO", source: "live" | "manual") {
  return {
    schema: "polybase.route.v1", status: "simulated", source, created_at: new Date().toISOString(),
    matched_event_id: market.id, market_name: market.name, outcome: side,
    requested_shares: result.requested, unfilled_shares: result.unfilled,
    estimated_total_usd: result.total, estimated_fees_usd: result.fees, gas_usd: result.gas,
    legs: (["Polymarket", "Kalshi"] as const).flatMap((venue) => {
      const fills = result.fills.filter((f) => f.venue === venue);
      const shares = fills.reduce((s, f) => s + f.shares, 0);
      if (!shares) return [];
      return [{ venue, action: "BUY", outcome: side, shares, limit_price: Math.max(...fills.map((f) => f.price)), identifier: venue === "Polymarket" ? market.polyToken : market.kalshiTicker }];
    }),
  };
}
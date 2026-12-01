import { describe, it, expect } from "vitest";
import { routeOrder, routingBlueprint } from "@/lib/smart-router";
import { sortBook } from "@/lib/orderbook";
import type { FeeProfile } from "@/lib/portfolio";
const profile = { kalshi_fee_tier: "none", polymarket_tier: "none", custom_gas_offset_usd: 0 } as FeeProfile;
const book = (price: number, size: number) => sortBook({ bids: [], asks: [{ price, size }] });
describe("read-only smart routing", () => {
  it("splits 100 shares across cheaper depth then the second venue", () => {
    const r = routeOrder({ poly: book(0.4, 40), kalshi: book(0.5, 100), side: "YES", shares: 100, maxPrice: 0.6, profile });
    expect(r.polyShares).toBe(40); expect(r.kalshiShares).toBe(60);
    expect(r.total).toBe(46); expect(r.savings).toBe(4);
  });
  it("deducts Kalshi fees and fixed gas from claimed savings", () => {
    const r = routeOrder({ poly: book(0.4, 40), kalshi: book(0.5, 100), side: "YES", shares: 100, maxPrice: 0.6, profile: { ...profile, kalshi_fee_tier: "standard", custom_gas_offset_usd: 1 } });
    expect(r.fees).toBe(1.05); expect(r.gas).toBe(1);
    expect(r.total).toBeCloseTo(48.05); expect(r.savings).toBeCloseTo(3.70);
  });
  it("avoids the cheaper Polymarket book when gas erases the benefit", () => {
    const r = routeOrder({ poly: book(0.4, 100), kalshi: book(0.5, 100), side: "YES", shares: 10, maxPrice: 0.6, profile: { ...profile, custom_gas_offset_usd: 2 } });
    expect(r.polyShares).toBe(0); expect(r.total).toBe(5);
  });
  it("never crosses the price limit or invents missing liquidity", () => {
    const r = routeOrder({ poly: book(0.4, 20), kalshi: book(0.6, 100), side: "YES", shares: 100, maxPrice: 0.5, profile });
    expect(r.filled).toBe(20); expect(r.unfilled).toBe(80); expect(r.savings).toBeNull();
  });
  it("routes NO using the complementary YES bids", () => {
    const poly = sortBook({ bids: [{ price: 0.7, size: 50 }], asks: [] });
    const r = routeOrder({ poly, kalshi: null, side: "NO", shares: 50, maxPrice: 0.4, profile });
    expect(r.vwap).toBeCloseTo(0.3); expect(r.filled).toBe(50);
  });
  it("exports simulated payloads only, with explicit missing identifiers", () => {
    const r = routeOrder({ poly: book(0.4, 100), kalshi: null, side: "YES", shares: 10, maxPrice: 0.5, profile });
    const payload = routingBlueprint(r, { id: "manual", name: "My market", polyToken: null, kalshiTicker: null }, "YES", "manual");
    expect(payload.status).toBe("simulated"); expect(payload.legs[0]?.identifier).toBeNull();
  });
});
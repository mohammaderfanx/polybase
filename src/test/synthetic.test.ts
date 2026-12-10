import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { basketBlueprint, evaluateBasket, guaranteedPairNet, inverseNormal, normalCdf, type SyntheticInput } from "@/lib/synthetic";

const base: SyntheticInput = {
  capital: 100,
  correlation: 0,
  logic: "AND",
  gasUsd: 0,
  legs: [
    { id: "a", matchedEventId: "fed", eventName: "Fed cut", venue: "Kalshi", side: "YES", weightPct: 50, entryPrice: 0.4, probability: 0.6 },
    { id: "b", matchedEventId: "tech", eventName: "Tech rally", venue: "Polymarket", side: "NO", weightPct: 50, entryPrice: 0.3, probability: 0.25 },
  ],
};

describe("synthetic basket engine", () => {
  it("enumerates every resolution with normalized probabilities", () => {
    const { result, issues } = evaluateBasket(base);
    expect(issues).toEqual([]);
    expect(result?.scenarios).toHaveLength(4);
    expect(result?.scenarios.reduce((sum, row) => sum + row.probability, 0)).toBeCloseTo(1, 12);
    expect(result?.scenarios.find((row) => row.key === "11")?.pnl).toBeCloseTo(125 - 100 - 2.1, 8);
  });

  it("uses Gaussian-copula dependence without changing independent expected P&L", () => {
    const independent = evaluateBasket(base).result;
    const correlated = evaluateBasket({ ...base, correlation: 0.7 }).result;
    if (!independent || !correlated) throw new Error("Expected valid baskets");
    expect(correlated.scenarios.reduce((sum, row) => sum + row.probability, 0)).toBeCloseTo(1, 10);
    expect(correlated.expectedPnl).toBeCloseTo(independent.expectedPnl, 6);
    expect(correlated.allYesProbability).toBeGreaterThan(independent.allYesProbability);
  });

  it("requires IF-THEN to have an antecedent and at least one consequent", () => {
    expect(validateMessage({ ...base, logic: "IF_THEN", legs: [firstLeg()] })).toContain("IF-THEN needs at least two legs.");
  });

  it("aborts a simulated multi-leg plan only above 1.5% adverse slippage", () => {
    expect(basketBlueprint(base, 1.5, {}).leg_risk_guardrail.would_abort).toBe(false);
    expect(basketBlueprint(base, 1.5001, {}).leg_risk_guardrail.would_abort).toBe(true);
    expect(basketBlueprint({ ...base, legs: [{ ...firstLeg(), weightPct: 100 }] }, 2, {}).legs).toHaveLength(1);
  });

  it("keeps inverse-normal and CDF round trips accurate", () => {
    for (const p of [0.001, 0.1, 0.5, 0.9, 0.999]) expect(normalCdf(inverseNormal(p))).toBeCloseTo(p, 6);
  });

  it("keeps Polymarket outcome tokens unset rather than using condition IDs", () => {
    const blueprint = basketBlueprint(base, 1, { tech: { polyConditionId: "condition-123", kalshiTicker: null } });
    const leg = blueprint.legs.find((item) => item.venue === "Polymarket");
    expect(leg?.identifier).toBeNull();
    expect(leg?.condition_id).toBe("condition-123");
  });

  it("fails closed for invalid adverse slippage", () => {
    expect(basketBlueprint(base, NaN, {}).leg_risk_guardrail.would_abort).toBe(true);
    expect(basketBlueprint(base, -1, {}).leg_risk_guardrail.would_abort).toBe(true);
  });
});

function firstLeg() {
  const leg = base.legs[0];
  if (!leg) throw new Error("Missing test leg");
  return leg;
}

function validateMessage(input: SyntheticInput) {
  return evaluateBasket(input).issues.join(" ");
}

describe("negative-spread false-positive guard", () => {
  it("never returns a positive guaranteed pair when payout cannot cover principal, fees and gas", () => {
    fc.assert(fc.property(
      fc.record({
        yesPrice: fc.double({ min: 0.01, max: 0.99, noNaN: true }),
        noPrice: fc.double({ min: 0.01, max: 0.99, noNaN: true }),
        contracts: fc.double({ min: 0.01, max: 10000, noNaN: true }),
        gasUsd: fc.double({ min: 0, max: 100, noNaN: true }),
        yesVenue: fc.constantFrom("Polymarket" as const, "Kalshi" as const),
        noVenue: fc.constantFrom("Polymarket" as const, "Kalshi" as const),
      }),
      (input) => {
        const net = guaranteedPairNet(input);
        expect(net).not.toBeNull();
        if (net !== null && net > 0) expect(input.contracts - input.contracts * (input.yesPrice + input.noPrice) - input.gasUsd).toBeGreaterThan(0);
      },
    ), { numRuns: 500 });
  });
});

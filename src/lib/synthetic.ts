import type { FeeProfile, Venue } from "./portfolio";

export type BasketSide = "YES" | "NO";
export type BasketLogic = "AND" | "OR" | "IF_THEN";

export interface SyntheticLeg {
  id: string;
  matchedEventId: string;
  eventName: string;
  venue: Venue;
  side: BasketSide;
  weightPct: number;
  entryPrice: number;
  probability: number;
}

export interface SyntheticInput {
  capital: number;
  correlation: number;
  logic: BasketLogic;
  legs: SyntheticLeg[];
  gasUsd: number;
  profile?: FeeProfile | null;
}

export interface ResolutionScenario {
  key: string;
  outcomes: Record<string, boolean>;
  probability: number;
  pnl: number;
  payout: number;
  conditionHit: boolean;
}

const polyRates: Record<string, number> = { standard: 0, taker: 0.01, none: 0 };
const kalshiRates: Record<string, number> = { standard: 0.07, maker: 0.0175, none: 0 };
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const erf = (x: number) => {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
  return sign * y;
};
export const normalCdf = (x: number) => 0.5 * (1 + erf(x / Math.sqrt(2)));

/** Deterministic inverse CDF; bisection avoids rational-approximation failures near its branch boundaries. */
export function inverseNormal(p: number) {
  if (p <= 0) return -8;
  if (p >= 1) return 8;
  let low = -8;
  let high = 8;
  for (let iteration = 0; iteration < 48; iteration++) {
    const midpoint = (low + high) / 2;
    if (normalCdf(midpoint) < p) low = midpoint;
    else high = midpoint;
  }
  return (low + high) / 2;
}

export function entryFee(venue: Venue, contracts: number, price: number, profile?: FeeProfile | null) {
  if (venue === "Polymarket") return Math.max(0, (polyRates[profile?.polymarket_tier ?? "standard"] ?? 0) * contracts * price);
  const rate = kalshiRates[profile?.kalshi_fee_tier ?? "standard"] ?? 0.07;
  return Math.max(0, Math.ceil((rate * contracts * price * (1 - price) - 1e-10) * 100) / 100);
}

/** Net guaranteed value of one matched YES + NO pair; non-positive values are never opportunities. */
export function guaranteedPairNet(input: { yesVenue: Venue; noVenue: Venue; yesPrice: number; noPrice: number; contracts: number; gasUsd?: number; profile?: FeeProfile | null }) {
  const { contracts, yesPrice, noPrice } = input;
  if (![contracts, yesPrice, noPrice].every(Number.isFinite) || contracts <= 0 || yesPrice <= 0 || noPrice <= 0 || yesPrice >= 1 || noPrice >= 1) return null;
  const fees = entryFee(input.yesVenue, contracts, yesPrice, input.profile) + entryFee(input.noVenue, contracts, noPrice, input.profile);
  return contracts - contracts * (yesPrice + noPrice) - fees - Math.max(0, input.gasUsd ?? 0);
}

export function validateBasket(input: SyntheticInput) {
  const issues: string[] = [];
  if (!Number.isFinite(input.capital) || input.capital <= 0) issues.push("Capital must be greater than zero.");
  if (!Number.isFinite(input.correlation) || input.correlation < 0 || input.correlation > 0.95) issues.push("Correlation must be between 0% and 95%.");
  if (!Number.isFinite(input.gasUsd) || input.gasUsd < 0) issues.push("Gas must be zero or greater.");
  if (input.legs.length < 1 || input.legs.length > 8) issues.push("Use between 1 and 8 legs.");
  if (input.logic === "IF_THEN" && input.legs.length < 2) issues.push("IF-THEN needs at least two legs.");
  const weight = input.legs.reduce((sum, leg) => sum + leg.weightPct, 0);
  if (Math.abs(weight - 100) > 0.01) issues.push("Leg weights must total 100%.");
  const ids = new Set<string>();
  const eventProbabilities = new Map<string, number>();
  input.legs.forEach((leg, index) => {
    if (ids.has(leg.id)) issues.push(`Leg ${index + 1} has a duplicate identifier.`);
    ids.add(leg.id);
    if (!leg.matchedEventId) issues.push(`Choose a market for leg ${index + 1}.`);
    if (![leg.weightPct, leg.entryPrice, leg.probability].every(Number.isFinite) || leg.weightPct <= 0 || leg.weightPct > 100) issues.push(`Leg ${index + 1} needs a positive weight.`);
    if (leg.entryPrice <= 0 || leg.entryPrice >= 1) issues.push(`Leg ${index + 1} entry price must be between 0¢ and 100¢.`);
    if (leg.probability < 0 || leg.probability > 1) issues.push(`Leg ${index + 1} probability must be between 0% and 100%.`);
    const existing = eventProbabilities.get(leg.matchedEventId);
    if (existing !== undefined && Math.abs(existing - leg.probability) > 1e-9) issues.push(`Legs on ${leg.eventName || `event ${index + 1}`} must use the same YES probability.`);
    eventProbabilities.set(leg.matchedEventId, leg.probability);
  });
  return issues;
}

interface PricedLeg extends SyntheticLeg { contracts: number; principal: number; fee: number }

export function expectedBasketPnl(input: SyntheticInput) {
  if (validateBasket(input).length) return null;
  const legs = priceLegs(input);
  const gas = legs.some((leg) => leg.venue === "Polymarket") ? input.gasUsd : 0;
  return legs.reduce((sum, leg) => sum + leg.contracts * (leg.side === "YES" ? leg.probability : 1 - leg.probability) - leg.principal - leg.fee, 0) - gas;
}

function priceLegs(input: SyntheticInput): PricedLeg[] {
  return input.legs.map((leg) => {
    const allocation = input.capital * leg.weightPct / 100;
    const rawContracts = allocation / leg.entryPrice;
    const contracts = leg.venue === "Kalshi" ? Math.floor(rawContracts) : rawContracts;
    const principal = contracts * leg.entryPrice;
    return { ...leg, contracts, principal, fee: entryFee(leg.venue, contracts, leg.entryPrice, input.profile) };
  });
}

function eventOutcomes(legs: SyntheticLeg[], key: string, eventIds: string[]) {
  const outcomes = Object.fromEntries(eventIds.map((id, index) => [id, key[index] === "1"]));
  const hits = new Map<string, boolean>();
  for (const leg of legs) {
    const yes = outcomes[leg.matchedEventId] ?? false;
    const hit = leg.side === "YES" ? yes : !yes;
    hits.set(leg.id, hit);
  }
  return { outcomes, hits };
}

function conditionHits(logic: BasketLogic, hits: boolean[]) {
  if (logic === "AND") return hits.every(Boolean);
  if (logic === "OR") return hits.some(Boolean);
  return hits.length > 0 && (!hits[0] || hits.slice(1).every(Boolean));
}

/**
 * Enumerates every binary resolution. Correlation uses a one-factor Gaussian copula,
 * numerically integrated over the shared latent factor; scenario masses are normalized.
 */
function jointProbabilities(eventIds: string[], legs: SyntheticLeg[], correlation: number) {
  const probabilities = eventIds.map((id) => clamp01(legs.find((leg) => leg.matchedEventId === id)?.probability ?? 0.5));
  const keys = Array.from({ length: 2 ** eventIds.length }, (_, index) => index.toString(2).padStart(eventIds.length, "0"));
  if (correlation === 0) {
    return keys.map((key) => ({ key, probability: [...key].reduce((mass, bit, index) => mass * (bit === "1" ? (probabilities[index] ?? 0.5) : 1 - (probabilities[index] ?? 0.5)), 1) }));
  }
  const rho = Math.min(0.95, Math.max(0, correlation));
  const root = Math.sqrt(rho);
  const independentScale = Math.sqrt(1 - rho);
  const thresholds = probabilities.map(inverseNormal);
  const weighted = keys.map((key) => ({ key, probability: 0 }));
  const steps = 80;
  const lower = -6;
  const upper = 6;
  const h = (upper - lower) / steps;
  for (let step = 0; step <= steps; step++) {
    const z = lower + step * h;
    const simpsonWeight = (step === 0 || step === steps ? 1 : step % 2 ? 4 : 2) * h / 3;
    const density = Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
    const conditional = thresholds.map((threshold) => clamp01(normalCdf((threshold - root * z) / independentScale)));
    weighted.forEach((row) => {
      const likelihood = [...row.key].reduce((mass, bit, index) => mass * (bit === "1" ? (conditional[index] ?? 0.5) : 1 - (conditional[index] ?? 0.5)), 1);
      row.probability += likelihood * density * simpsonWeight;
    });
  }
  const total = weighted.reduce((sum, row) => sum + row.probability, 0);
  return weighted.map((row) => ({ ...row, probability: total > 0 ? row.probability / total : 0 }));
}

function tailMetrics(scenarios: ResolutionScenario[]) {
  const sorted = [...scenarios].sort((a, b) => a.pnl - b.pnl);
  let remaining = 0.05;
  let tailProbability = 0;
  let tailPnl = 0;
  let boundary = 0;
  for (const scenario of sorted) {
    if (remaining <= 0) break;
    const used = Math.min(remaining, scenario.probability);
    tailPnl += scenario.pnl * used;
    tailProbability += used;
    remaining -= used;
    boundary = scenario.pnl;
  }
  return { var95Usd: Math.max(0, -boundary), expectedShortfall95Usd: Math.max(0, tailProbability ? -tailPnl / tailProbability : 0) };
}

export function evaluateBasket(input: SyntheticInput) {
  const issues = validateBasket(input);
  if (issues.length) return { issues, result: null };
  const legs = priceLegs(input);
  const eventIds = [...new Set(legs.map((leg) => leg.matchedEventId))];
  const principal = legs.reduce((sum, leg) => sum + leg.principal, 0);
  const fees = legs.reduce((sum, leg) => sum + leg.fee, 0);
  const gas = legs.some((leg) => leg.venue === "Polymarket") ? input.gasUsd : 0;
  const scenarios: ResolutionScenario[] = jointProbabilities(eventIds, legs, input.correlation).map(({ key, probability }) => {
    const { outcomes, hits } = eventOutcomes(legs, key, eventIds);
    const payout = legs.reduce((sum, leg) => sum + (hits.get(leg.id) ? leg.contracts : 0), 0);
    return { key, outcomes, probability, payout, pnl: payout - principal - fees - gas, conditionHit: conditionHits(input.logic, legs.map((leg) => hits.get(leg.id) ?? false)) };
  });
  // Expected contract value is linear and depends only on marginals, not copula integration error.
  const expectedPayout = legs.reduce((sum, leg) => {
    const yesProbability = leg.probability;
    return sum + leg.contracts * (leg.side === "YES" ? yesProbability : 1 - yesProbability);
  }, 0);
  const expectedPnl = expectedPayout - principal - fees - gas;
  const conditionProbability = scenarios.reduce((sum, scenario) => sum + (scenario.conditionHit ? scenario.probability : 0), 0);
  const conditionalPnl = conditionProbability > 0 ? scenarios.reduce((sum, scenario) => sum + (scenario.conditionHit ? scenario.pnl * scenario.probability : 0), 0) / conditionProbability : null;
  const byEvent = new Map<string, { yes: PricedLeg[]; no: PricedLeg[] }>();
  legs.forEach((leg) => {
    const group = byEvent.get(leg.matchedEventId) ?? { yes: [], no: [] };
    group[leg.side === "YES" ? "yes" : "no"].push(leg);
    byEvent.set(leg.matchedEventId, group);
  });
  let theoreticalHedgeOffsetUsd = 0;
  let pairedNetUsd = 0;
  byEvent.forEach((group) => {
    const yesContracts = group.yes.reduce((sum, leg) => sum + leg.contracts, 0);
    const noContracts = group.no.reduce((sum, leg) => sum + leg.contracts, 0);
    const pairedContracts = Math.min(yesContracts, noContracts);
    if (!pairedContracts || !group.yes.length || !group.no.length) return;
    theoreticalHedgeOffsetUsd += pairedContracts;
    const yesPrincipal = group.yes.reduce((sum, leg) => sum + leg.principal, 0);
    const noPrincipal = group.no.reduce((sum, leg) => sum + leg.principal, 0);
    const yesPrice = yesPrincipal / yesContracts;
    const noPrice = noPrincipal / noContracts;
    const yesLeg = group.yes[0];
    const noLeg = group.no[0];
    if (!yesLeg || !noLeg) return;
    const net = guaranteedPairNet({ yesVenue: yesLeg.venue, noVenue: noLeg.venue, yesPrice, noPrice, contracts: pairedContracts, profile: input.profile ?? null });
    pairedNetUsd += net ?? 0;
  });
  const totalCost = principal + fees + gas;
  const allYes = eventIds.map(() => "1").join("");
  const allNo = eventIds.map(() => "0").join("");
  const allYesProbability = scenarios.find((scenario) => scenario.key === allYes)?.probability ?? 0;
  const allNoProbability = scenarios.find((scenario) => scenario.key === allNo)?.probability ?? 0;
  const independentAllYes = eventIds.reduce((product, id) => product * (legs.find((leg) => leg.matchedEventId === id)?.probability ?? 0.5), 1);
  return { issues, result: {
    legs, eventIds, scenarios, principal, fees, gas, totalCost, expectedPnl,
    expectedYieldPct: totalCost > 0 ? expectedPnl / totalCost * 100 : null,
    bestPnl: Math.max(...scenarios.map((scenario) => scenario.pnl)),
    worstPnl: Math.min(...scenarios.map((scenario) => scenario.pnl)),
    ...tailMetrics(scenarios), conditionProbability, conditionalPnl,
    theoreticalHedgeOffsetUsd, pairedNetUsd,
    allYesProbability, allNoProbability,
    tailConcentration: independentAllYes > 0 ? allYesProbability / independentAllYes : null,
  } };
}

export type BasketEvaluation = ReturnType<typeof evaluateBasket>;

export function basketBlueprint(input: SyntheticInput, adverseSlippagePct: number, identifiers: Record<string, { polyConditionId: string | null; kalshiTicker: string | null }>) {
  const evaluation = evaluateBasket(input);
  const wouldAbort = !Number.isFinite(adverseSlippagePct) || adverseSlippagePct < 0 || (input.legs.length > 1 && adverseSlippagePct > 1.5);
  return {
    schema: "polybase.synthetic_basket.v1",
    status: "simulated" as const,
    created_at: new Date().toISOString(),
    logic: input.logic,
    capital_usd: input.capital,
    correlation: input.correlation,
    estimated_fees_usd: evaluation.result?.fees ?? null,
    gas_usd: evaluation.result?.gas ?? null,
    expected_pnl_usd: evaluation.result?.expectedPnl ?? null,
    legs: evaluation.result?.legs.map((leg, index) => ({
      sequence: index + 1,
      venue: leg.venue,
      action: "BUY" as const,
      outcome: leg.side,
      contracts: leg.contracts,
      limit_price: leg.entryPrice,
      matched_event_id: leg.matchedEventId,
      identifier: leg.venue === "Polymarket" ? null : identifiers[leg.matchedEventId]?.kalshiTicker ?? null,
      condition_id: leg.venue === "Polymarket" ? identifiers[leg.matchedEventId]?.polyConditionId ?? null : null,
      identifier_type: leg.venue === "Polymarket" ? "outcome_token_required" : "market_ticker",
    })) ?? [],
    leg_risk_guardrail: {
      maximum_adverse_slippage_pct: 1.5,
      observed_adverse_slippage_pct: adverseSlippagePct,
      would_abort: wouldAbort,
      note: "Simulation only. Cross-venue atomic execution and fill detection are not connected.",
    },
  };
}

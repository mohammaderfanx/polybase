/** Binary-contract Kelly sizing. cost includes expected per-contract fees. */
export function kellySize(probability: number, cost: number, bankroll: number, fraction: number) {
  if (![probability, cost, bankroll, fraction].every(Number.isFinite) || probability < 0 || probability > 1 || cost <= 0 || cost >= 1 || bankroll < 0 || fraction < 0 || fraction > 1) return null;
  const allocation = Math.max(0, Math.min(1, (probability - cost) / (1 - cost))) * fraction;
  const budget = bankroll * allocation;
  return { allocation, budget, shares: Math.floor(budget / cost) };
}
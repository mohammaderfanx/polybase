import { z } from "zod";

export const clearingVenues = ["Polymarket_Intl", "Polymarket_US", "Kalshi"] as const;
export type ClearingVenue = typeof clearingVenues[number];
export const jurisdictions = ["US_DOMESTIC", "EU_EEA", "UK", "APAC_NON_RESTRICTED", "OFFSHORE"] as const;
export const venueLabels: Record<ClearingVenue, string> = {
  Polymarket_Intl: "Polymarket International", Polymarket_US: "Polymarket US", Kalshi: "Kalshi",
};
export const eligibilitySchema = z.object({
  entity_jurisdiction: z.enum(jurisdictions), eligible_venues: z.array(z.enum(clearingVenues)),
  blocked_categories: z.array(z.string()), kyc_tier_verified: z.boolean(),
  verification_reference: z.string().nullable(), verification_expires_at: z.string().nullable(),
});
export type Eligibility = z.infer<typeof eligibilitySchema>;
/** Provider authorization is necessary; declarations and missing category classifications fail closed. */
export function venueAccess(profile: unknown, venue: ClearingVenue, category: string, now = Date.now()) {
  const parsed = eligibilitySchema.safeParse(profile);
  if (!parsed.success || !parsed.data.kyc_tier_verified || !parsed.data.verification_reference) return { allowed: false, reason: "External KYC verification required" };
  const p = parsed.data;
  const expiry = Date.parse(p.verification_expires_at ?? "");
  if (!Number.isFinite(expiry) || expiry <= now) return { allowed: false, reason: "Verification expired" };
  if (p.entity_jurisdiction === "US_DOMESTIC" && venue === "Polymarket_Intl") return { allowed: false, reason: "US domestic entities cannot access offshore pools" };
  if (!category.trim() || p.blocked_categories.some((c) => c === "*" || c.toLowerCase() === category.toLowerCase())) return { allowed: false, reason: "Category is restricted or unclassified" };
  if (!p.eligible_venues.includes(venue)) return { allowed: false, reason: "Venue not authorized by verification provider" };
  return { allowed: true, reason: "Provider-authorized" };
}
export const capitalInput = z.object({
  shares: z.number().positive().max(1e9), exitPrice: z.number().positive().max(1),
  days: z.number().min(1).max(3650), exitFees: z.number().min(0).max(1e9),
  settlementFees: z.number().min(0).max(1e9), alternativeApr: z.number().min(-99).max(1000),
});
export function capitalVelocity(input: z.infer<typeof capitalInput>) {
  const p = capitalInput.parse(input);
  const exitNet = p.shares * p.exitPrice - p.exitFees;
  const resolutionNet = p.shares - p.settlementFees;
  if (exitNet <= 0 || resolutionNet <= 0) return { exitNet, resolutionNet, holdApr: null, reinvested: null, advantage: null };
  const holdApr = Math.expm1(Math.log(resolutionNet / exitNet) * 365 / p.days) * 100;
  const reinvested = exitNet * Math.pow(1 + p.alternativeApr / 100, p.days / 365);
  return { exitNet, resolutionNet, holdApr: Number.isFinite(holdApr) ? holdApr : null, reinvested, advantage: reinvested - resolutionNet };
}
export function fundingGap(required: number, fiat: number, onchain: number, reserve: number) {
  if (![required, fiat, onchain, reserve].every((n) => Number.isFinite(n) && n >= 0)) throw new Error("Non-negative balances required");
  return { shortfall: Math.max(0, required + reserve - fiat - onchain), fiatShortfall: Math.max(0, required - fiat), available: fiat + onchain };
}
export function macroOverlay(contracts: number, probabilityShift: number, instrumentPnlPerUnit: number) {
  if (![contracts, probabilityShift, instrumentPnlPerUnit].every(Number.isFinite) || Math.abs(probabilityShift) > 1 || instrumentPnlPerUnit === 0) return null;
  const eventPnl = contracts * probabilityShift;
  return { eventPnl, hedgeUnits: -eventPnl / instrumentPnlPerUnit };
}
export type LedgerRecord = { sequence: number; record_text: string; previous_hash: string; record_hash: string };
export async function sha256(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}
export async function verifyLedger(records: LedgerRecord[]) {
  let previous = "0".repeat(64), sequence = 1;
  for (const r of records) {
    if (r.sequence !== sequence || r.previous_hash !== previous || await sha256(previous + r.record_text) !== r.record_hash) return false;
    previous = r.record_hash; sequence++;
  }
  return true;
}

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { diffHoldings } from "./reconcile";
import { fetchKalshi, fetchPolymarket } from "./venues.server";

type Db = SupabaseClient<Database>;

/** Re-reads each account from its venue (Polymarket data API mirrors Polygon holdings; Kalshi portfolio ledger) and logs mismatches. Never edits positions. */
export async function reconcileAccounts(db: Db, opts: { userId?: string; trigger: "nightly" | "manual" }) {
  let q = db.from("venue_accounts").select("id,user_id,venue,identifier");
  if (opts.userId) q = q.eq("user_id", opts.userId);
  const { data: accounts } = await q;
  const out = { accounts: 0, mismatches: 0, errors: 0 };
  for (const a of accounts ?? []) {
    out.accounts++;
    try {
      let live;
      if (a.venue === "Polymarket") live = await fetchPolymarket(a.identifier);
      else {
        const keyId = process.env["KALSHI_API_KEY_ID"], pem = process.env["KALSHI_PRIVATE_KEY"];
        if (!keyId || !pem) throw new Error("Kalshi API key not configured");
        live = await fetchKalshi(keyId, pem);
      }
      const { data: stored } = await db.from("positions").select("market_key,outcome,shares,market_title").eq("account_id", a.id);
      const diffs = diffHoldings((stored ?? []).map((p) => ({ ...p, shares: Number(p.shares) })), live);
      const { data: run } = await db.from("reconciliation_runs").insert({ user_id: a.user_id, account_id: a.id, venue: a.venue, trigger: opts.trigger, checked: live.length, mismatches: diffs.length }).select("id").single();
      if (run && diffs.length) {
        await db.from("reconciliation_discrepancies").insert(diffs.map((d) => ({ ...d, run_id: run.id, user_id: a.user_id, account_id: a.id, venue: a.venue })));
      }
      out.mismatches += diffs.length;
    } catch (e) {
      out.errors++;
      const msg = (e instanceof Error ? e.message : String(e)).slice(0, 300);
      await db.from("reconciliation_runs").insert({ user_id: a.user_id, account_id: a.id, venue: a.venue, trigger: opts.trigger, error: msg });
    }
  }
  return out;
}

import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { RefreshCw, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VenueBadge } from "@/components/AppHeader";
import { supabase } from "@/integrations/supabase/client";
import { runReconciliation } from "@/lib/reconcile.functions";

export const Route = createFileRoute("/_authenticated/reconciliation")({
  head: () => ({ meta: [
    { title: "Reconciliation — PolyBase" },
    { name: "description", content: "Nightly check of stored positions against Polymarket and Kalshi records." },
    { property: "og:title", content: "Reconciliation — PolyBase" },
    { property: "og:description", content: "Review cross-venue position discrepancies without changing holdings automatically." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Reconciliation,
});

const KIND: Record<string, string> = { missing_locally: "Missing in PolyBase", missing_on_venue: "Not at venue", size_mismatch: "Size mismatch" };

function Reconciliation() {
  const qc = useQueryClient();
  const [showResolved, setShowResolved] = useState(false);
  const runs = useQuery({ queryKey: ["recon-runs"], queryFn: async () => (await supabase.from("reconciliation_runs").select("*").order("ran_at", { ascending: false }).limit(30)).data ?? [] });
  const discs = useQuery({ queryKey: ["recon-discs"], queryFn: async () => (await supabase.from("reconciliation_discrepancies").select("*").order("detected_at", { ascending: false }).limit(300)).data ?? [] });
  const run = useServerFn(runReconciliation);
  const runNow = useMutation({ mutationFn: () => run(), onSuccess: () => { qc.invalidateQueries({ queryKey: ["recon-runs"] }); qc.invalidateQueries({ queryKey: ["recon-discs"] }); } });
  const resolve = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("reconciliation_discrepancies").update({ resolved_at: new Date().toISOString() }).eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["recon-discs"] }),
  });
  const rows = (discs.data ?? []).filter((d) => showResolved || !d.resolved_at);
  const open = (discs.data ?? []).filter((d) => !d.resolved_at).length;
  const res = runNow.data;

  return (
    <main className="mx-auto max-w-[1600px] space-y-4 p-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-mono text-lg font-bold">Reconciliation</h1>
          <p className="text-xs text-muted-foreground">Every night at 03:00 UTC PolyBase re-reads each account from Polymarket (on-chain Polygon holdings) and Kalshi's ledger and logs any mismatch. Nothing is changed automatically — sync to refresh.</p>
        </div>
        <Button size="sm" onClick={() => runNow.mutate()} disabled={runNow.isPending}><RefreshCw className={runNow.isPending ? "animate-spin" : ""} />Run check now</Button>
      </div>
      {res && <p className="font-mono text-xs text-muted-foreground">{res.ok ? `Checked ${res.accounts} account(s): ${res.mismatches} mismatch(es), ${res.errors} error(s).` : res.error}</p>}
      {runNow.error && <p className="font-mono text-xs text-loss">Check failed. Try again shortly.</p>}

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-sm font-semibold">Discrepancies <span className="text-muted-foreground">({open} open)</span></h2>
          <label className="flex items-center gap-2 font-mono text-xs"><input type="checkbox" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} />Show resolved</label>
        </div>
        <div className="overflow-x-auto rounded-sm border">
          <table className="w-full font-mono text-xs">
            <thead className="bg-muted/40 text-left text-muted-foreground"><tr>
              <th className="p-2">Detected</th><th className="p-2">Venue</th><th className="p-2">Market</th><th className="p-2">Side</th><th className="p-2">Issue</th>
              <th className="p-2 text-right">PolyBase</th><th className="p-2 text-right">Venue</th><th className="p-2"></th>
            </tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">{discs.isLoading ? "Loading…" : "No discrepancies — your records match the venues."}</td></tr>}
              {rows.map((d) => (
                <tr key={d.id} className={`border-t ${d.resolved_at ? "opacity-50" : ""}`}>
                  <td className="whitespace-nowrap p-2">{new Date(d.detected_at).toLocaleString()}</td>
                  <td className="p-2"><VenueBadge venue={d.venue} /></td>
                  <td className="max-w-[320px] truncate p-2" title={d.market_key}>{d.market_title}</td>
                  <td className="p-2">{d.outcome}</td>
                  <td className={`p-2 ${d.kind === "size_mismatch" ? "text-amber-400" : "text-loss"}`}>{KIND[d.kind] ?? d.kind}</td>
                  <td className="num p-2 text-right">{Number(d.stored_shares).toLocaleString()}</td>
                  <td className="num p-2 text-right">{Number(d.venue_shares).toLocaleString()}</td>
                  <td className="p-2 text-right">{!d.resolved_at && <Button size="sm" variant="ghost" className="h-6" onClick={() => resolve.mutate(d.id)}><Check />Resolve</Button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="font-mono text-sm font-semibold">Recent runs</h2>
        <div className="overflow-x-auto rounded-sm border">
          <table className="w-full font-mono text-xs">
            <thead className="bg-muted/40 text-left text-muted-foreground"><tr><th className="p-2">When</th><th className="p-2">Venue</th><th className="p-2">Type</th><th className="p-2 text-right">Positions</th><th className="p-2 text-right">Mismatches</th><th className="p-2">Status</th></tr></thead>
            <tbody>
              {(runs.data ?? []).length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">No runs yet. The first nightly check runs at 03:00 UTC.</td></tr>}
              {(runs.data ?? []).map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="whitespace-nowrap p-2">{new Date(r.ran_at).toLocaleString()}</td>
                  <td className="p-2"><VenueBadge venue={r.venue} /></td>
                  <td className="p-2">{r.trigger}</td>
                  <td className="num p-2 text-right">{r.checked}</td>
                  <td className="num p-2 text-right">{r.mismatches}</td>
                  <td className={`max-w-[360px] truncate p-2 ${r.error ? "text-loss" : "text-gain"}`} title={r.error ?? ""}>{r.error ?? "OK"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

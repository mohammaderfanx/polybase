import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Download, Plus, LockKeyhole, FileCheck2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { clearingContextQ } from "@/lib/clearing.queries";
import { eventsQ } from "@/lib/queries";
import { jurisdictions, clearingVenues, venueLabels, venueAccess, verifyLedger } from "@/lib/clearing";
import { ClearingShell, WorkspaceSelect, ClearingMetric, downloadJson } from "@/components/ClearingShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { z } from "zod";
export const Route = createFileRoute("/_authenticated/otc")({
  head: () => ({ meta: [{ title: "Institutional Block RFQ Desk — PolyBase" }, { name: "description", content: "Private indicative block requests, external eligibility checks and hash-linked RFQ records." }, { property: "og:title", content: "Institutional Block RFQ Desk — PolyBase" }, { property: "og:description", content: "Workspace-only simulated RFQs and tamper-evident exports without custody or execution." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(clearingContextQ), context.queryClient.ensureQueryData(eventsQ)]), component: OtcPage,
});
const inputSchema = z.object({ event: z.string().min(1), size: z.coerce.number().int().min(1).max(1e9), price: z.coerce.number().gt(0).lt(100), minimum: z.coerce.number().int().min(1), hours: z.coerce.number().min(1).max(168) }).refine((v) => v.minimum <= v.size, { message: "Minimum fill must not exceed block size" });
function OtcPage() {
  const context = useSuspenseQuery(clearingContextQ).data;
  const events = useSuspenseQuery(eventsQ).data;
  const qc = useQueryClient();
  const [orgId, setOrgId] = useState(""); const org = orgId || context.orgs[0]?.id || "";
  const profile = context.profiles.find((p) => p.organization_id === org);
  const [jurisdiction, setJurisdiction] = useState<typeof jurisdictions[number]>("US_DOMESTIC");
  const [eventId, setEventId] = useState(""); const [side, setSide] = useState<"YES" | "NO">("YES");
  const [size, setSize] = useState("100000"); const [price, setPrice] = useState("50"); const [minimum, setMinimum] = useState("10000"); const [hours, setHours] = useState("24");
  const [rail, setRail] = useState<"Polygon_pUSD" | "Kalshi_DCO" | "Atomic_Escrow">("Kalshi_DCO");
  const [anonymous, setAnonymous] = useState(true); const [busy, setBusy] = useState(false);
  const role = useQuery({ queryKey: ["clearing-role", org], enabled: !!org, queryFn: async () => { const user = await supabase.auth.getUser(); if (!user.data.user) return null; const result = await supabase.rpc("org_role_of", { _org: org, _user: user.data.user.id }); if (result.error) throw result.error; return result.data; } });
  const rfqs = useQuery({ queryKey: ["rfqs", org], enabled: !!org, queryFn: async () => { const result = await supabase.from("otc_rfq_blocks").select("*").eq("maker_org_id", org).order("created_at", { ascending: false }).limit(100); if (result.error) throw result.error; return result.data; } });
  const ledger = useQuery({ queryKey: ["clearing-ledger", org], enabled: !!org, queryFn: async () => { const result = await supabase.from("clearing_audit_ledger").select("*", { count: "exact" }).eq("organization_id", org).order("sequence").limit(2000); if (result.error) throw result.error; return { rows: result.data ?? [], count: result.count ?? 0 }; } });
  const canPost = role.data === "owner" || role.data === "admin" || role.data === "trader";
  const canDeclare = role.data === "owner" || role.data === "admin";
  const declare = async () => {
    setBusy(true);
    try { const result = profile ? await supabase.from("venue_jurisdiction_profiles").update({ entity_jurisdiction: jurisdiction }).eq("organization_id", org) : await supabase.from("venue_jurisdiction_profiles").insert({ organization_id: org, entity_jurisdiction: jurisdiction }); if (result.error) throw result.error; await qc.invalidateQueries({ queryKey: ["clearing-context"] }); toast.success("Declaration saved. External verification is required."); } catch { toast.error("Declaration could not be saved"); } finally { setBusy(false); }
  };
  const post = async () => {
    const parsed = inputSchema.safeParse({ event: eventId, size, price, minimum, hours });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Check request values"); return; }
    setBusy(true);
    try { const p = parsed.data; const result = await supabase.from("otc_rfq_blocks").insert({ maker_org_id: org, matched_event_id: p.event, side, block_size_contracts: p.size, limit_price: p.price / 100, minimum_fill_contracts: p.minimum, settlement_rail: rail, expires_at: new Date(Date.now() + p.hours * 3600000).toISOString(), anonymous }); if (result.error) throw result.error; await Promise.all([qc.invalidateQueries({ queryKey: ["rfqs", org] }), qc.invalidateQueries({ queryKey: ["clearing-ledger", org] })]); toast.success("Indicative RFQ recorded"); } catch { toast.error("RFQ could not be recorded"); } finally { setBusy(false); }
  };
  const exportLedger = async () => {
    if (!ledger.data || ledger.data.count !== ledger.data.rows.length) { toast.error("The ledger exceeds this export limit"); return; }
    const valid = await verifyLedger(ledger.data.rows);
    if (!valid) { toast.error("Ledger integrity check failed"); return; }
    downloadJson("polybase-indicative-rfq-ledger.json", { schema: "polybase.clearing.audit.v1", organization_id: org, exported_at: new Date().toISOString(), status: "indicative_only", integrity: "sha256-chain", external_anchor: null, regulatory_certification: false, head_hash: ledger.data.rows.at(-1)?.record_hash ?? "0".repeat(64), records: ledger.data.rows });
    toast.success("Hash chain verified and exported");
  };
  const open = (rfqs.data ?? []).filter((r) => Date.parse(r.expires_at) > Date.now());
  return <ClearingShell title="Institutional Block RFQ Desk" label="CLEARING" actions={<WorkspaceSelect orgs={context.orgs} value={org} onChange={setOrgId} />}>
    {!org && <p className="text-muted-foreground">Create a workspace on Team to open your desk.</p>}
    <div className="grid grid-cols-2 gap-5 border-b pb-5 md:grid-cols-4"><ClearingMetric label="Recent open RFQs" value={String(open.length)} /><ClearingMetric label="Indicative notional" value={`$${open.reduce((s, r) => s + r.block_size_contracts * r.limit_price, 0).toLocaleString()}`} /><ClearingMetric label="Verified venues" value={String(clearingVenues.filter((v) => venueAccess(profile, v, "Macro / Economics").allowed).length)} /><ClearingMetric label="Settlement" value="Not connected" /></div>
    <section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-sm font-semibold"><LockKeyhole className="size-4 text-warn" />Jurisdiction fence</h2><span className="font-mono text-xs text-warn">{profile?.entity_jurisdiction ?? "NO DECLARATION"} · {profile?.kyc_tier_verified ? "Check provider authorization" : "Unverified"}</span></div>
      <div className="grid gap-3 md:grid-cols-3">{clearingVenues.map((v) => { const access = venueAccess(profile, v, "Macro / Economics"); return <div key={v} className="border-l-2 border-border pl-3"><h3 className="text-xs font-semibold">{venueLabels[v]}</h3><p className="mt-1 font-mono text-[10px] text-muted-foreground">{v === "Polymarket_Intl" ? "Polygon / pUSD" : v === "Polymarket_US" ? "QCX LLC / USD" : "Kalshi Klear / USD"}</p><p className={`mt-2 text-xs ${access.allowed ? "text-gain" : "text-warn"}`}>{access.reason}</p></div>; })}</div>
      {canDeclare && <div className="flex flex-wrap items-center gap-2"><Select value={jurisdiction} onValueChange={(v) => setJurisdiction(z.enum(jurisdictions).parse(v))}><SelectTrigger className="w-full sm:w-64" aria-label="Entity jurisdiction"><SelectValue /></SelectTrigger><SelectContent>{jurisdictions.map((j) => <SelectItem key={j} value={j}>{j.replaceAll("_", " ")}</SelectItem>)}</SelectContent></Select><Button size="sm" variant="outline" disabled={busy} onClick={declare}>Save declaration</Button><span className="text-xs text-muted-foreground">Changing jurisdiction invalidates verification.</span></div>}
    </section>
    <div className="grid gap-6 border-t pt-5 xl:grid-cols-[300px_minmax(0,1fr)]"><section className="space-y-4 xl:border-r xl:pr-5"><h2 className="text-sm font-semibold">New indicative RFQ</h2><span className="font-mono text-[10px] text-warn">PRIVATE WORKSPACE / SIMULATION</span>
      <label className="block space-y-1"><span className="label-caps">Event</span><Select value={eventId} onValueChange={setEventId}><SelectTrigger aria-label="RFQ event"><SelectValue placeholder="Select matched event" /></SelectTrigger><SelectContent>{events.map((e) => <SelectItem key={e.id} value={e.id}>{e.event_name}</SelectItem>)}</SelectContent></Select></label>
      <div className="grid grid-cols-2 gap-2">{(["YES", "NO"] as const).map((s) => <Button key={s} size="sm" variant={side === s ? "secondary" : "outline"} aria-pressed={side === s} onClick={() => setSide(s)}>{s}</Button>)}</div>
      <Field label="Block contracts" value={size} onChange={setSize} /><Field label="Limit price cents" value={price} onChange={setPrice} /><Field label="Minimum fill contracts" value={minimum} onChange={setMinimum} /><Field label="Expires in hours" value={hours} onChange={setHours} />
      <label className="block space-y-1"><span className="label-caps">Proposed settlement rail</span><Select value={rail} onValueChange={(v) => setRail(z.enum(["Polygon_pUSD", "Kalshi_DCO", "Atomic_Escrow"]).parse(v))}><SelectTrigger aria-label="Settlement rail"><SelectValue /></SelectTrigger><SelectContent>{["Polygon_pUSD", "Kalshi_DCO", "Atomic_Escrow"].map((r) => <SelectItem key={r} value={r}>{r.replaceAll("_", " ")}</SelectItem>)}</SelectContent></Select></label>
      <label className="flex items-center justify-between gap-2 text-xs">Hide author in blotter<Switch checked={anonymous} onCheckedChange={setAnonymous} aria-label="Hide RFQ author" /></label>
      <Button className="w-full" size="sm" disabled={!canPost || busy || !eventId} onClick={post}><Plus />Record indicative RFQ</Button>
      <p className="text-[11px] text-muted-foreground">RFQs are visible only within this workspace. No negotiation, fills, transfers or clearing occur. Author identity remains in the private audit record.</p>
    </section><section className="min-w-0 space-y-4"><div className="flex flex-wrap justify-between gap-2"><h2 className="text-sm font-semibold">RFQ blotter</h2><Button variant="outline" size="sm" disabled={!ledger.data?.rows.length || ledger.data.count > 2000} onClick={exportLedger}><Download />Export verified ledger</Button></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-xs"><thead className="border-y text-left text-muted-foreground"><tr>{["Event", "Side", "Block", "Limit", "Min fill", "Rail", "Expires", "Status"].map((h) => <th key={h} className="p-2 font-normal">{h}</th>)}</tr></thead><tbody>{rfqs.data?.map((r) => <tr key={r.id} className="border-b"><td className="p-2">{events.find((e) => e.id === r.matched_event_id)?.event_name ?? r.matched_event_id}<div className="font-mono text-[9px] text-muted-foreground">{r.anonymous ? "Anonymous author" : r.created_by}</div></td><td className="p-2 font-mono text-primary">{r.side}</td><td className="num p-2">{r.block_size_contracts.toLocaleString()}</td><td className="num p-2">{(r.limit_price * 100).toFixed(2)}¢</td><td className="num p-2">{r.minimum_fill_contracts.toLocaleString()}</td><td className="p-2">{r.settlement_rail}</td><td className="p-2">{new Date(r.expires_at).toLocaleString()}</td><td className="p-2 text-warn">{Date.parse(r.expires_at) > Date.now() ? "Indicative" : "Expired"}</td></tr>)}{!rfqs.data?.length && <tr><td colSpan={8} className="py-14 text-center text-muted-foreground">{rfqs.isError ? "RFQs could not load" : rfqs.isPending && org ? "Loading RFQs…" : "No indicative RFQs in this workspace"}</td></tr>}</tbody></table></div>
      <div className="flex items-start gap-2 border-t pt-4 text-xs text-muted-foreground"><FileCheck2 className="size-4 shrink-0" /><p>{ledger.isError ? "Audit ledger unavailable." : `${ledger.data?.count ?? 0} hash-linked records.`} Exports verify the complete chain up to 2,000 records. Without an independent external anchor, hashes do not establish regulatory compliance or prevent full-chain replacement.</p></div>
    </section></div>
  </ClearingShell>;
}
function Field({ label, value, onChange }: { label: string; value: string; onChange: (s: string) => void }) { return <label className="block space-y-1"><span className="label-caps">{label}</span><Input aria-label={label} className="num" type="number" value={value} onChange={(e) => onChange(e.target.value)} /></label>; }

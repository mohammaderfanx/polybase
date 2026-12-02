import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Save, Copy, Download, ExternalLink, Plus, X, ArrowRightLeft } from "lucide-react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { eventsQ, profileQ } from "@/lib/queries";
import { useBook } from "@/lib/market-store";
import { sortBook, type Book, type Level } from "@/lib/orderbook";
import { routeOrder, routingBlueprint } from "@/lib/smart-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import { VenueBadge } from "@/components/AppHeader";
import type { FeeProfile, Venue } from "@/lib/portfolio";

export const Route = createFileRoute("/_authenticated/router")({
  head: () => ({ meta: [
    { title: "Smart Order Router — PolyBase" },
    { name: "description", content: "Compare fee-aware cross-venue order splits, price limits and VWAP using live depth or your own market inputs." },
    { property: "og:title", content: "Smart Order Router — PolyBase" },
    { property: "og:description", content: "Read-only Polymarket and Kalshi order blueprints with fee-adjusted routing estimates." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(eventsQ), context.queryClient.ensureQueryData(profileQ)]),
  component: RouterPage,
});
type DepthInput = { id: number; price: string; size: string };
const dollars = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cents = (n: number) => `${(n * 100).toFixed(2)}¢`;
const depthBook = (rows: DepthInput[], side: "YES" | "NO"): Book => {
  const asks: Level[] = rows.map((r) => ({ price: Number(r.price) / 100, size: Number(r.size) }));
  return sortBook(side === "YES" ? { bids: [], asks } : { bids: asks.map((l) => ({ ...l, price: 1 - l.price })), asks: [] });
};

function RouterPage() {
  const { data: events } = useSuspenseQuery(eventsQ);
  const savedProfile = useSuspenseQuery(profileQ).data as FeeProfile | null;
  const [eventId, setEventId] = useState("");
  const [source, setSource] = useState<"live" | "manual">("live");
  const [side, setSide] = useState<"YES" | "NO">("YES");
  const [shares, setShares] = useState("1000");
  const [limit, setLimit] = useState("60");
  const [name, setName] = useState("");
  const [polyTier, setPolyTier] = useState(savedProfile?.polymarket_tier ?? "standard");
  const [kalshiTier, setKalshiTier] = useState(savedProfile?.kalshi_fee_tier ?? "standard");
  const [gas, setGas] = useState(String(savedProfile?.custom_gas_offset_usd ?? 0));
  const [polyRows, setPolyRows] = useState<DepthInput[]>([{ id: 1, price: "", size: "" }]);
  const [kalshiRows, setKalshiRows] = useState<DepthInput[]>([{ id: 1, price: "", size: "" }]);
  const [now, setNow] = useState(() => Date.now());
  const matched = events.filter((e) => e.polymarket_condition_id && e.kalshi_ticker);
  const event = matched.find((e) => e.id === eventId) ?? matched[0];
  const polyLive = useBook("Polymarket", event?.id ?? "");
  const kalshiLive = useBook("Kalshi", event?.id ?? "");
  useEffect(() => {
    const timer = window.setInterval(() => { if (!document.hidden) setNow(Date.now()); }, 1000);
    return () => window.clearInterval(timer);
  }, []);
  const fresh = (b: Book | undefined) => b && now - b.ts <= 15_000 ? b : null;
  const poly = source === "manual" ? depthBook(polyRows, side) : fresh(polyLive);
  const kalshi = source === "manual" ? depthBook(kalshiRows, side) : fresh(kalshiLive);
  const profile = { ...(savedProfile ?? {}), polymarket_tier: polyTier, kalshi_fee_tier: kalshiTier, custom_gas_offset_usd: Number(gas) } as FeeProfile;
  const result = useMemo(() => routeOrder({ poly, kalshi, side, shares: Number(shares), maxPrice: Number(limit) / 100, profile }), [poly, kalshi, side, shares, limit, polyTier, kalshiTier, gas, savedProfile]);
  const valid = Number.isFinite(Number(shares)) && Number(shares) >= 1 && Number(shares) <= 1_000_000_000 && Number.isInteger(Number(shares)) && Number(limit) > 0 && Number(limit) < 100 && Number(gas) >= 0 && Number.isFinite(Number(gas));
  const blueprint = routingBlueprint(result, { id: source === "live" ? event?.id ?? "" : "manual", name: source === "live" ? event?.event_name ?? "" : name.trim(), polyToken: null, kalshiTicker: source === "live" ? event?.kalshi_ticker ?? null : null }, side, source);
  const canExport = valid && result.filled > 0 && (source === "live" ? !!event : !!name.trim());
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(blueprint, null, 2)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = "polybase-route.json"; a.click(); URL.revokeObjectURL(url);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(blueprint, null, 2)); toast.success("Simulated blueprint copied"); }
    catch { toast.error("Clipboard unavailable. Download the blueprint instead."); }
  };
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const saved = useQuery({ queryKey: ["routes"], queryFn: async () => { const { data, error } = await supabase.from("smart_order_routes").select("id, created_at, target_side, total_target_shares, poly_allocation_pct, expected_vwap, estimated_fee_savings_usd, blueprint").order("created_at", { ascending: false }).limit(8); if (error) throw error; return data; } });
  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from("smart_order_routes").insert({ matched_event_id: source === "live" ? event?.id ?? null : null, target_side: side, total_target_shares: result.filled, poly_allocation_pct: result.polyShares / result.filled * 100, kalshi_allocation_pct: result.kalshiShares / result.filled * 100, expected_vwap: result.allInVwap, estimated_fee_savings_usd: result.savings, blueprint: blueprint as never });
    setSaving(false);
    if (error) { toast.error("Could not save this simulation."); return; }
    toast.success("Simulation saved"); qc.invalidateQueries({ queryKey: ["routes"] });
  };
  const popOut = () => {
    const popup = window.open("/router", "polybase-routing-desk", "popup,width=1100,height=850");
    if (!popup) toast.error("Allow pop-ups to open the routing desk.");
  };
  return <main className="mx-auto max-w-[1600px] space-y-5 p-4 md:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
      <div><div className="mb-1 flex items-center gap-2 font-mono text-[10px] text-muted-foreground"><ArrowRightLeft className="size-3" /> EXECUTION DESK <span className="text-warn">/ SIMULATED</span></div>
        <h1 className="text-xl font-semibold">Smart Order Router</h1></div>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" title="Open independent routing window" aria-label="Open routing window" onClick={popOut}><ExternalLink /></Button>
        <Button variant="outline" size="icon" title="Download simulated blueprint" aria-label="Download blueprint" disabled={!canExport} onClick={download}><Download /></Button>
        <Button variant="outline" size="sm" disabled={!canExport || saving} onClick={save}><Save />Save</Button>
        <Button size="sm" disabled={!canExport} onClick={copy}><Copy />Copy blueprint</Button>
      </div>
    </div>
    <div className="grid gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
      <section className="space-y-4 border-b pb-5 xl:border-r xl:border-b-0 xl:pr-6">
        <div className="flex gap-1" aria-label="Depth source">
          {(["live", "manual"] as const).map((s) => <Button key={s} variant={source === s ? "secondary" : "ghost"} size="sm" aria-pressed={source === s} onClick={() => setSource(s)}>{s === "live" ? "Live depth" : "Manual depth"}</Button>)}
        </div>
        {source === "live" ? <label className="block space-y-1.5"><span className="label-caps">Matched market</span>
          <Select value={event?.id ?? ""} onValueChange={setEventId}><SelectTrigger aria-label="Matched market"><SelectValue placeholder="No matched markets" /></SelectTrigger><SelectContent>{matched.map((e) => <SelectItem key={e.id} value={e.id}>{e.event_name}</SelectItem>)}</SelectContent></Select>
        </label> : <label className="block space-y-1.5"><span className="label-caps">Market name</span><Input aria-label="Market name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} /></label>}
        <div><div className="label-caps mb-1.5">Buy outcome</div><div className="grid grid-cols-2 gap-1">{(["YES", "NO"] as const).map((s) => <Button key={s} variant={side === s ? "secondary" : "outline"} size="sm" aria-pressed={side === s} onClick={() => setSide(s)}>{s}</Button>)}</div></div>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5"><span className="label-caps">Target shares</span><Input className="num" aria-label="Target shares" type="number" min="1" step="1" value={shares} onChange={(e) => setShares(e.target.value)} /></label>
          <label className="space-y-1.5"><span className="label-caps">Limit price ¢</span><Input className="num" aria-label="Limit price cents" type="number" min="0.01" max="99.99" step="0.01" value={limit} onChange={(e) => setLimit(e.target.value)} /></label>
        </div>
        <div className="space-y-3 border-t pt-4">
          <h2 className="text-xs font-semibold">Fee assumptions</h2>
          <Tier label="Polymarket fee tier" value={polyTier} options={["standard", "taker", "none"]} onChange={setPolyTier} />
          <Tier label="Kalshi fee tier" value={kalshiTier} options={["standard", "maker", "none"]} onChange={setKalshiTier} />
          <label className="block space-y-1.5"><span className="label-caps">Polymarket gas offset $</span><Input aria-label="Gas offset dollars" className="num" type="number" min="0" step="0.01" value={gas} onChange={(e) => setGas(e.target.value)} /></label>
        </div>
        {!valid && <p role="alert" className="text-xs text-loss">Enter whole shares, a limit between 0 and 100¢, and a non-negative gas offset.</p>}
        {source === "live" && <div className="space-y-1 border-t pt-3 text-xs text-muted-foreground"><BookAge venue="Polymarket" book={polyLive} now={now} /><BookAge venue="Kalshi" book={kalshiLive} now={now} /></div>}
      </section>
      <div className="min-w-0 space-y-6">
        <section className="grid grid-cols-2 gap-x-4 gap-y-5 border-b pb-5 md:grid-cols-4">
          <Metric label="All-in VWAP" value={valid && result.filled ? cents(result.allInVwap) : "—"} />
          <Metric label="Estimated savings" value={valid && result.savings !== null ? dollars(result.savings) : "—"} gain={result.savings !== null && result.savings > 0} />
          <Metric label="Estimated capital" value={valid && result.filled ? dollars(result.total) : "—"} />
          <Metric label="Shares routed" value={valid ? `${result.filled.toLocaleString()} / ${result.requested.toLocaleString()}` : "—"} />
        </section>
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-semibold">Venue allocation</h2><span className="font-mono text-[10px] text-muted-foreground">{side} · BUY</span></div>
          <div className="flex h-10 w-full overflow-hidden rounded-sm bg-muted" aria-label="Venue allocation">
            {result.filled > 0 && valid ? <>
              {result.polyShares > 0 && <div className="flex min-w-0 items-center justify-center overflow-hidden bg-poly text-background" style={{ flex: result.polyShares }}><span className="truncate px-1 font-mono text-xs">{(result.polyShares / result.filled * 100).toFixed(1)}%</span></div>}
              {result.kalshiShares > 0 && <div className="flex min-w-0 items-center justify-center overflow-hidden bg-kalshi text-background" style={{ flex: result.kalshiShares }}><span className="truncate px-1 font-mono text-xs">{(result.kalshiShares / result.filled * 100).toFixed(1)}%</span></div>}
            </> : <span className="m-auto text-xs text-muted-foreground">No routable depth</span>}
          </div>
          <div className="flex flex-wrap justify-between gap-3 text-xs"><span className="flex items-center gap-2"><VenueBadge venue="Polymarket" />{valid ? result.polyShares.toLocaleString() : "—"} shares</span><span className="flex items-center gap-2"><VenueBadge venue="Kalshi" />{valid ? result.kalshiShares.toLocaleString() : "—"} shares</span></div>
        </section>
        {source === "manual" && <section className="grid gap-5 md:grid-cols-2"><DepthEditor venue="Polymarket" rows={polyRows} onChange={setPolyRows} side={side} /><DepthEditor venue="Kalshi" rows={kalshiRows} onChange={setKalshiRows} side={side} /></section>}
        <section>
          <h2 className="mb-3 text-sm font-semibold">Routing ladder</h2>
          <div className="overflow-x-auto"><table className="w-full min-w-[460px] text-xs"><thead className="border-y text-left text-muted-foreground"><tr>{["Venue", "Price", "Shares", "Est. fees", "Cost"].map((h) => <th key={h} className="px-2 py-2 font-normal">{h}</th>)}</tr></thead><tbody>
            {valid && result.fills.map((f, i) => <tr key={`${f.venue}-${i}`} className="border-b"><td className="px-2 py-2"><VenueBadge venue={f.venue} /></td><td className="num px-2">{cents(f.price)}</td><td className="num px-2">{f.shares.toLocaleString()}</td><td className="num px-2">{dollars(f.fees)}</td><td className="num px-2">{dollars(f.price * f.shares + f.fees)}</td></tr>)}
            {(!valid || !result.fills.length) && <tr><td colSpan={5} className="py-10 text-center text-muted-foreground">{source === "manual" ? "Enter ask prices and available shares for this outcome." : "Waiting for fresh orderbook depth."}</td></tr>}
          </tbody></table></div>
        </section>
        {valid && result.unfilled > 0 && result.filled > 0 && <div role="status" className="border-l-2 border-warn pl-3 text-xs text-warn">Partial route: {result.unfilled.toLocaleString()} shares exceed available depth within your limit.</div>}
        <section className="grid gap-4 border-t pt-4 text-xs sm:grid-cols-3">
          <div><div className="label-caps mb-1">Price-only VWAP</div><span className="num">{valid && result.filled ? cents(result.vwap) : "—"}</span></div>
          <div><div className="label-caps mb-1">Fees + gas</div><span className="num">{valid && result.filled ? dollars(result.fees + result.gas) : "—"}</span></div>
          <div><div className="label-caps mb-1">Best full single venue</div><span className="num">{result.singleTotal !== null && valid ? `${result.singleVenue} · ${dollars(result.singleTotal)}` : "Insufficient full-order depth"}</span></div>
        </section>
        <section className="border-t pt-4"><h2 className="mb-3 text-sm font-semibold">Saved simulations</h2>
          {saved.data?.length ? <ul className="divide-y text-xs">{saved.data.map((r) => <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2"><span>{String((r.blueprint as { market_name?: string })?.market_name ?? "Market")} · {r.target_side} · {Number(r.total_target_shares).toLocaleString()} sh</span><span className="num text-muted-foreground">{Number(r.poly_allocation_pct).toFixed(0)}% Poly · {cents(Number(r.expected_vwap))} · {new Date(r.created_at).toLocaleString()}</span></li>)}</ul> : <p className="text-xs text-muted-foreground">{saved.isError ? "Saved simulations could not load." : "No saved simulations yet."}</p>}
        </section>
        <div className="space-y-2 border-t pt-4 text-[11px] text-muted-foreground">
          <p>Simulation only. Estimates walk displayed L2 depth, round Kalshi fees per level and include gas. Maker tiers do not guarantee maker fills or rebates. No orders are sent.</p>
          <p>{source === "live" ? "Books older than 15 seconds are excluded. Confirm market equivalence before using a blueprint. Polymarket outcome token IDs must be supplied separately." : "Manual depth is not live market data. Confirm market identifiers, prices and available liquidity independently."}</p>
        </div>
      </div>
    </div>
  </main>;
}
function Metric({ label, value, gain = false }: { label: string; value: string; gain?: boolean }) {
  return <div className="min-w-0"><div className="label-caps mb-2">{label}</div><div className={`num break-words text-lg font-semibold ${gain ? "text-gain" : "text-foreground"}`}>{value}</div></div>;
}
function Tier({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (s: string) => void }) {
  return <label className="block space-y-1.5"><span className="label-caps">{label}</span><Select value={value} onValueChange={onChange}><SelectTrigger aria-label={label}><SelectValue /></SelectTrigger><SelectContent>{options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select></label>;
}
function BookAge({ venue, book, now }: { venue: Venue; book: Book | undefined; now: number }) {
  const age = book ? Math.max(0, Math.floor((now - book.ts) / 1000)) : null;
  return <div className="flex justify-between"><span>{venue}</span><span className={age === null || age > 15 ? "text-warn" : "text-gain"}>{age === null ? "No book" : age > 15 ? `Stale · ${age}s` : `${age}s ago`}</span></div>;
}
function DepthEditor({ venue, rows, onChange, side }: { venue: Venue; rows: DepthInput[]; onChange: (rows: DepthInput[]) => void; side: "YES" | "NO" }) {
  const update = (id: number, field: "price" | "size", value: string) => onChange(rows.map((r) => r.id === id ? { ...r, [field]: value } : r));
  return <div className="space-y-2">
    <div className="flex items-center justify-between"><h3 className="text-xs font-semibold">{venue} {side} asks</h3><Button size="icon" variant="ghost" className="size-6" disabled={rows.length >= 20} title={`Add ${venue} price level`} aria-label={`Add ${venue} price level`} onClick={() => onChange([...rows, { id: Math.max(0, ...rows.map((r) => r.id)) + 1, price: "", size: "" }])}><Plus /></Button></div>
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_24px] gap-2 text-[10px] text-muted-foreground"><span>Price ¢</span><span>Available shares</span><span /></div>
    {rows.map((r, i) => <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_24px] items-center gap-2">
      <Input className="num h-8" aria-label={`${venue} price ${i + 1}`} type="number" min="0.01" max="99.99" step="0.01" value={r.price} onChange={(e) => update(r.id, "price", e.target.value)} />
      <Input className="num h-8" aria-label={`${venue} shares ${i + 1}`} type="number" min="1" step="1" value={r.size} onChange={(e) => update(r.id, "size", e.target.value)} />
      <Button size="icon" variant="ghost" className="size-6" title="Remove price level" aria-label={`Remove ${venue} level ${i + 1}`} disabled={rows.length === 1} onClick={() => onChange(rows.filter((row) => row.id !== r.id))}><X /></Button>
    </div>)}
  </div>;
}
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Copy, Download, Network, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { eventsQ, profileQ } from "@/lib/queries";
import { basketBlueprint, evaluateBasket, type BasketLogic, type SyntheticLeg } from "@/lib/synthetic";
import type { FeeProfile, MatchedEvent, Venue } from "@/lib/portfolio";
import { VenueBadge } from "@/components/AppHeader";
import { PayoffSurface } from "@/components/PayoffSurface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/studio")({
  head: () => ({ meta: [
    { title: "Synthetic Basket Studio — PolyBase" },
    { name: "description", content: "Build read-only multi-event prediction-market baskets with fee-adjusted resolution scenarios, joint probabilities and simulated leg-risk controls." },
    { property: "og:title", content: "Synthetic Basket Studio — PolyBase" },
    { property: "og:description", content: "Model cross-venue structured payoffs and every binary resolution without sending orders." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(eventsQ), context.queryClient.ensureQueryData(profileQ)]),
  component: StudioPage,
});

const money = (value: number | null) => value === null ? "—" : `${value >= 0 ? "+" : "−"}${Math.abs(value).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 })}`;
const plainMoney = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const newLeg = (event: MatchedEvent): SyntheticLeg => ({ id: crypto.randomUUID(), matchedEventId: event.id, eventName: event.event_name, venue: event.polymarket_condition_id ? "Polymarket" : "Kalshi", side: "YES", weightPct: 100, entryPrice: 0.5, probability: 0.5 });
const equalWeights = (legs: SyntheticLeg[]) => legs.map((leg, index) => ({ ...leg, weightPct: index === legs.length - 1 ? 100 - Math.floor(10000 / legs.length) / 100 * (legs.length - 1) : Math.floor(10000 / legs.length) / 100 }));
const storedLegsSchema = z.array(z.object({
  id: z.string(), matchedEventId: z.string(), eventName: z.string(),
  venue: z.enum(["Polymarket", "Kalshi"]), side: z.enum(["YES", "NO"]),
  weightPct: z.number().positive().max(100), entryPrice: z.number().positive().lt(1),
  probability: z.number().min(0).max(1),
})).min(1).max(8);
const configurationSchema = z.object({
  logic: z.enum(["AND", "OR", "IF_THEN"]).default("AND"),
  capital: z.number().positive().default(1000), gasUsd: z.number().nonnegative().default(0),
});

function StudioPage() {
  const { data: events } = useSuspenseQuery(eventsQ);
  const savedProfile = useSuspenseQuery(profileQ).data as FeeProfile | null;
  const [name, setName] = useState("Macro conditional basket");
  const [description, setDescription] = useState("Read-only structured payoff simulation");
  const [capital, setCapital] = useState(1000);
  const [correlation, setCorrelation] = useState(0.25);
  const [logic, setLogic] = useState<BasketLogic>("AND");
  const [gasUsd, setGasUsd] = useState(Number(savedProfile?.custom_gas_offset_usd ?? 0));
  const [slippage, setSlippage] = useState(1.5);
  const [legs, setLegs] = useState<SyntheticLeg[]>(() => events[0] ? [newLeg(events[0])] : []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isPublic, setIsPublic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const qc = useQueryClient();
  const user = useQuery({ queryKey: ["studio-user"], queryFn: async () => (await supabase.auth.getUser()).data.user?.id ?? null, staleTime: Infinity });
  const saved = useQuery({ queryKey: ["synthetic-baskets"], queryFn: async () => {
    const { data, error } = await supabase.from("synthetic_basket_strategies").select("*").order("created_at", { ascending: false }).limit(16);
    if (error) throw error;
    return data;
  } });
  const input = useMemo(() => ({ capital, correlation, logic, legs, gasUsd, profile: savedProfile }), [capital, correlation, logic, legs, gasUsd, savedProfile]);
  const evaluation = useMemo(() => evaluateBasket(input), [input]);
  const result = evaluation.result;
  const identifiers = useMemo(() => Object.fromEntries(events.map((event) => [event.id, { polyConditionId: event.polymarket_condition_id, kalshiTicker: event.kalshi_ticker }])), [events]);
  const blueprint = useMemo(() => basketBlueprint(input, slippage, identifiers), [input, slippage, identifiers]);
  const valid = !evaluation.issues.length && !!result && name.trim().length > 0;
  const blocked = blueprint.leg_risk_guardrail.would_abort;

  const updateLeg = (id: string, patch: Partial<SyntheticLeg>) => setLegs((current) => current.map((leg) => leg.id === id ? { ...leg, ...patch } : leg));
  const addLeg = () => {
    if (!events.length || legs.length >= 8) return;
    const event = events.find((candidate) => !legs.some((leg) => leg.matchedEventId === candidate.id)) ?? events[0];
    if (!event) return;
    setLegs((current) => equalWeights([...current, { ...newLeg(event), venue: "Kalshi" }]));
  };
  const reset = () => {
    setSelectedId(null); setName("Macro conditional basket"); setDescription("Read-only structured payoff simulation");
    setLegs(events[0] ? [newLeg(events[0])] : []); setLogic("AND"); setCorrelation(0.25); setIsPublic(false);
  };
  const load = (id: string) => {
    const row = saved.data?.find((item) => item.id === id);
    if (!row) return;
    const parsedLegs = storedLegsSchema.safeParse(row.constituents);
    const parsedConfiguration = configurationSchema.safeParse(row.configuration);
    if (!parsedLegs.success || !parsedConfiguration.success) {
      toast.error("This template contains invalid basket settings."); return;
    }
    setSelectedId(row.creator_id === user.data ? row.id : null); setName(row.name); setDescription(row.description); setCorrelation(Number(row.implied_correlation_score)); setIsPublic(row.is_public_template);
    setLegs(parsedLegs.data.map((leg) => ({ ...leg, id: crypto.randomUUID() })));
    setLogic(parsedConfiguration.data.logic);
    setCapital(parsedConfiguration.data.capital);
    setGasUsd(parsedConfiguration.data.gasUsd);
    toast.success("Basket loaded");
  };
  const save = async () => {
    if (!valid || !result) { toast.error("Resolve the basket checks before saving."); return; }
    setSaving(true);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setSaving(false); toast.error("Sign in again to save."); return; }
    const values = { name: name.trim(), description: description.trim(), constituents: legs as never, configuration: { logic, capital, gasUsd } as never, implied_correlation_score: correlation, composite_yield_pct: result.expectedYieldPct, is_public_template: isPublic };
    const response = selectedId
      ? await supabase.from("synthetic_basket_strategies").update(values).eq("id", selectedId).select("id").single()
      : await supabase.from("synthetic_basket_strategies").insert({ ...values, creator_id: auth.user.id }).select("id").single();
    setSaving(false);
    if (response.error) { toast.error(response.error.message); return; }
    setSelectedId(response.data.id);
    toast.success(isPublic ? "Public template saved" : "Private basket saved");
    qc.invalidateQueries({ queryKey: ["synthetic-baskets"] });
  };
  const removeSaved = async (id: string) => {
    const { error } = await supabase.from("synthetic_basket_strategies").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    if (selectedId === id) setSelectedId(null);
    toast.success("Basket deleted"); qc.invalidateQueries({ queryKey: ["synthetic-baskets"] });
  };
  const exportText = async (mode: "copy" | "download") => {
    const text = JSON.stringify(blueprint, null, 2);
    if (mode === "download") {
      const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = "polybase-synthetic-basket.json"; anchor.click(); URL.revokeObjectURL(url);
      return;
    }
    try { await navigator.clipboard.writeText(text); toast.success("Simulated basket copied"); }
    catch { toast.error("Clipboard unavailable. Download the blueprint instead."); }
  };
  const scenarios = useMemo(() => [...(result?.scenarios ?? [])].sort((a, b) => b.probability - a.probability), [result]);

  return <main className="mx-auto max-w-[1600px] space-y-5 p-4 md:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
      <div><div className="mb-1 flex items-center gap-2 font-mono text-[10px] text-muted-foreground"><Network className="size-3" /> APEX STRUCTURING <span className="text-warn">/ SIMULATED</span></div><h1 className="text-xl font-semibold">Synthetic Basket Studio</h1></div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={reset}>New</Button><Button variant="outline" size="sm" disabled={!valid || saving} onClick={save}><Save />{saving ? "Saving…" : selectedId ? "Update" : "Save"}</Button><Button variant="outline" size="icon" aria-label="Download basket" title="Download simulated blueprint" disabled={!valid || blocked} onClick={() => exportText("download")}><Download /></Button><Button size="sm" disabled={!valid || blocked} onClick={() => exportText("copy")}><Copy />Copy blueprint</Button></div>
    </div>
    {!events.length ? <section className="panel p-8 text-center"><h2 className="font-semibold">No matched markets available</h2><p className="mt-2 text-xs text-muted-foreground">Add and sync venue accounts first. Basket legs use matched Polymarket and Kalshi events.</p></section> : <div className="grid gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
      <section className="min-w-0 space-y-4 border-b pb-5 xl:border-r xl:border-b-0 xl:pr-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
          <label className="block space-y-1.5"><span className="label-caps">Basket name</span><Input aria-label="Basket name" value={name} maxLength={120} onChange={(event) => setName(event.target.value)} /></label>
          <label className="block space-y-1.5"><span className="label-caps">Description</span><Input aria-label="Basket description" value={description} maxLength={2000} onChange={(event) => setDescription(event.target.value)} /></label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5"><span className="label-caps">Capital budget $</span><Input className="num" aria-label="Capital budget" type="number" min="1" step="100" value={capital} onChange={(event) => setCapital(Number(event.target.value))} /></label>
          <label className="space-y-1.5"><span className="label-caps">Gas allowance $</span><Input className="num" aria-label="Gas allowance" type="number" min="0" step="0.01" value={gasUsd} onChange={(event) => setGasUsd(Number(event.target.value))} /></label>
        </div>
        <label className="block space-y-1.5"><span className="label-caps">Logic lens</span><Select value={logic} onValueChange={(value) => setLogic(value as BasketLogic)}><SelectTrigger aria-label="Basket logic"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="AND">AND · all conditions</SelectItem><SelectItem value="OR">OR · any condition</SelectItem><SelectItem value="IF_THEN">IF-THEN · first implies rest</SelectItem></SelectContent></Select></label>
        <label className="block space-y-1.5"><span className="flex justify-between label-caps"><span>Gaussian correlation</span><span className="num text-foreground">{(correlation * 100).toFixed(0)}%</span></span><input aria-label="Gaussian correlation" className="w-full accent-primary" type="range" min="0" max="0.95" step="0.05" value={correlation} onChange={(event) => setCorrelation(Number(event.target.value))} /></label>
        <div className="flex items-center justify-between border-y py-3"><div><h2 className="text-xs font-semibold">Payoff nodes</h2><p className="mt-1 text-[10px] text-muted-foreground">Contract cashflows stay additive; logic selects joint scenarios.</p></div><Button variant="outline" size="sm" onClick={addLeg} disabled={legs.length >= 8}><Plus />Add leg</Button></div>
        <div className="relative space-y-3 before:absolute before:bottom-6 before:left-[7px] before:top-6 before:w-px before:bg-border">
          {legs.map((leg, index) => <article key={leg.id} className="panel relative ml-5 p-3">
            <span className="absolute -left-5 top-5 size-[15px] rounded-full border-2 border-primary bg-background" />
            <div className="mb-3 flex items-center justify-between"><span className="font-mono text-[10px] text-muted-foreground">NODE {String(index + 1).padStart(2, "0")} {logic === "IF_THEN" && index === 0 ? "· IF" : logic === "IF_THEN" ? "· THEN" : ""}</span><Button variant="ghost" size="icon" className="size-6" aria-label={`Remove leg ${index + 1}`} disabled={legs.length === 1} onClick={() => setLegs((current) => current.filter((item) => item.id !== leg.id))}><X /></Button></div>
            <Select value={leg.matchedEventId} onValueChange={(value) => { const event = events.find((item) => item.id === value); if (event) updateLeg(leg.id, { matchedEventId: event.id, eventName: event.event_name }); }}><SelectTrigger aria-label={`Market for leg ${index + 1}`}><SelectValue /></SelectTrigger><SelectContent>{events.map((event) => <SelectItem key={event.id} value={event.id}>{event.event_name}</SelectItem>)}</SelectContent></Select>
            <div className="mt-3 grid grid-cols-2 gap-2">{(["Polymarket", "Kalshi"] as Venue[]).map((venue) => <Button key={venue} variant={leg.venue === venue ? "secondary" : "outline"} size="sm" aria-pressed={leg.venue === venue} onClick={() => updateLeg(leg.id, { venue })}><VenueBadge venue={venue} /></Button>)}</div>
            <div className="mt-2 grid grid-cols-2 gap-2">{(["YES", "NO"] as const).map((side) => <Button key={side} variant={leg.side === side ? "secondary" : "outline"} size="sm" aria-pressed={leg.side === side} onClick={() => updateLeg(leg.id, { side })}>{side}</Button>)}</div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <NumberField label="Weight %" value={leg.weightPct} onChange={(value) => updateLeg(leg.id, { weightPct: value })} />
              <NumberField label="Entry ¢" value={leg.entryPrice * 100} onChange={(value) => updateLeg(leg.id, { entryPrice: value / 100 })} />
              <NumberField label="P(YES) %" value={leg.probability * 100} onChange={(value) => updateLeg(leg.id, { probability: value / 100 })} />
            </div>
          </article>)}
        </div>
        <Button variant="ghost" size="sm" className="w-full" onClick={() => setLegs(equalWeights(legs))}>Equalize weights</Button>
        {evaluation.issues.length > 0 && <div role="alert" className="border-l-2 border-loss pl-3 text-xs text-loss"><ul className="space-y-1">{evaluation.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul></div>}
      </section>
      <div className="min-w-0 space-y-6">
        {result ? <>
          <section className="grid grid-cols-2 gap-x-4 gap-y-5 border-b pb-5 md:grid-cols-3 2xl:grid-cols-6">
            <Metric label="Expected P&L" value={money(result.expectedPnl)} tone={result.expectedPnl} />
            <Metric label="Expected yield" value={result.expectedYieldPct === null ? "—" : `${result.expectedYieldPct.toFixed(2)}%`} tone={result.expectedYieldPct} />
            <Metric label="95% VaR" value={plainMoney(result.var95Usd)} />
            <Metric label="95% shortfall" value={plainMoney(result.expectedShortfall95Usd)} />
            <Metric label="Fees + gas" value={plainMoney(result.fees + result.gas)} />
            <Metric label="Capital at entry" value={plainMoney(result.totalCost)} />
          </section>
          <section className="grid gap-5 lg:grid-cols-3">
            <div className="panel p-3"><div className="label-caps">Logic condition</div><div className="num mt-2 text-lg">{(result.conditionProbability * 100).toFixed(2)}%</div><p className="mt-1 text-[11px] text-muted-foreground">Joint probability · conditional P&L {money(result.conditionalPnl)}</p></div>
            <div className="panel p-3"><div className="label-caps">Theoretical hedge offset</div><div className="num mt-2 text-lg">{plainMoney(result.theoreticalHedgeOffsetUsd)}</div><p className="mt-1 text-[11px] text-muted-foreground">Guaranteed paired payout; not venue-recognized margin.</p></div>
            <div className="panel p-3"><div className="label-caps">All-YES tail concentration</div><div className="num mt-2 text-lg">{result.tailConcentration === null ? "—" : `${result.tailConcentration.toFixed(2)}×`}</div><p className="mt-1 text-[11px] text-muted-foreground">Copula joint probability ÷ independent probability.</p></div>
          </section>
          <section className="panel p-3"><div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-semibold">Payoff scenario surface</h2><span className="font-mono text-[10px] text-muted-foreground">CPU / SVG</span></div><PayoffSurface input={input} /></section>
          <section className="panel overflow-hidden"><div className="flex items-center justify-between border-b p-3"><div><h2 className="text-sm font-semibold">Resolution distribution</h2><p className="mt-1 text-[10px] text-muted-foreground">Every one of {result.scenarios.length} joint outcomes, ranked by probability.</p></div><Button variant="ghost" size="sm" onClick={() => setShowAll(!showAll)}>{showAll ? "Top 16" : "Show all"}</Button></div><div className="max-h-[420px] overflow-auto"><table className="w-full min-w-[580px] text-xs"><thead className="sticky top-0 bg-card text-left text-muted-foreground"><tr>{["Resolution", "Probability", "Contract payout", "Net P&L", "Logic"].map((heading) => <th key={heading} className="border-b px-3 py-2 font-normal">{heading}</th>)}</tr></thead><tbody>{scenarios.slice(0, showAll ? undefined : 16).map((scenario) => <tr key={scenario.key} className="border-b last:border-0"><td className="px-3 py-2 font-mono text-[10px]">{result.eventIds.map((id) => { const event = events.find((item) => item.id === id); return <span key={id} className="mr-2 inline-block" title={event?.event_name}>{event?.event_name.slice(0, 16) ?? id}: <span className={scenario.outcomes[id] ? "text-gain" : "text-loss"}>{scenario.outcomes[id] ? "YES" : "NO"}</span></span>; })}</td><td className="num px-3">{(scenario.probability * 100).toFixed(2)}%</td><td className="num px-3">{plainMoney(scenario.payout)}</td><td className={`num px-3 ${scenario.pnl >= 0 ? "text-gain" : "text-loss"}`}>{money(scenario.pnl)}</td><td className="px-3">{scenario.conditionHit ? <span className="text-gain">HIT</span> : <span className="text-muted-foreground">—</span>}</td></tr>)}</tbody></table></div></section>
        </> : <section className="panel p-8 text-center text-sm text-muted-foreground">Resolve the basket inputs to calculate its payoff distribution.</section>}
        <section className="panel p-3"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-sm font-semibold">Leg-risk guardrail</h2><p className="mt-1 text-[11px] text-muted-foreground">A simulated plan aborts above 1.5% adverse slippage. No fill detection or atomic execution is connected.</p></div><label className="w-40 space-y-1.5"><span className="label-caps">Adverse slippage %</span><Input className="num" aria-label="Adverse slippage" type="number" min="0" step="0.1" value={slippage} onChange={(event) => setSlippage(Number(event.target.value))} /></label></div>{blocked && <p role="alert" className="mt-3 border-l-2 border-loss pl-3 text-xs text-loss">Blueprint export blocked: adverse slippage exceeds the 1.5% guardrail.</p>}</section>
        <section className="grid gap-5 border-t pt-5 lg:grid-cols-[1fr_280px]">
          <div><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">Saved baskets & public templates</h2><span className="font-mono text-[10px] text-muted-foreground">SELECT TO LOAD</span></div>{saved.data?.length ? <ul className="divide-y">{saved.data.map((row) => <li key={row.id} className="flex items-center gap-2 py-2"><Button variant="ghost" className="h-auto min-w-0 flex-1 flex-col items-start text-left" onClick={() => load(row.id)}><span className="block truncate text-xs">{row.name}</span><span className="mt-1 block font-mono text-[10px] text-muted-foreground">{row.is_public_template ? "PUBLIC TEMPLATE" : "PRIVATE"} · {Number(row.composite_yield_pct ?? 0).toFixed(2)}% · {new Date(row.created_at).toLocaleDateString()}</span></Button>{row.creator_id === user.data && <Button variant="ghost" size="icon" className="size-7" aria-label={`Delete ${row.name}`} onClick={() => removeSaved(row.id)}><Trash2 /></Button>}</li>)}</ul> : <p className="text-xs text-muted-foreground">{saved.isError ? "Saved baskets could not load." : "No saved baskets yet."}</p>}</div>
          <label className="flex items-start gap-3 border-l pl-4 text-xs"><input className="mt-0.5 accent-primary" type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} /><span><span className="font-semibold">Share as public template</span><span className="mt-1 block text-[11px] text-muted-foreground">Others can read its assumptions. Dollar values are your configured simulation budget, not verified performance.</span></span></label>
        </section>
        <p className="text-[11px] text-muted-foreground">Simulation only. Fees and gas are estimates; Polymarket identifiers in exports are condition IDs, not outcome token IDs. No orders are sent, and no cross-venue atomicity is claimed.</p>
      </div>
    </div>}
  </main>;
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <label className="space-y-1"><span className="label-caps text-[9px]">{label}</span><Input className="num h-8 px-1.5 text-[11px]" aria-label={label} type="number" step="0.01" value={Number(value.toFixed(4))} onChange={(event) => onChange(Number(event.target.value))} /></label>;
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: number | null }) {
  return <div className="min-w-0"><div className="label-caps mb-2">{label}</div><div className={`num break-words text-lg font-semibold ${tone === undefined || tone === null ? "text-foreground" : tone >= 0 ? "text-gain" : "text-loss"}`}>{value}</div></div>;
}

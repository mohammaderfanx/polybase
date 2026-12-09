import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { FeedManager, FeedStatus } from "@/components/FeedManager";
import { Button } from "@/components/ui/button";
import { CommandPalette } from "@/components/CommandPalette";

const nav = [
  { to: "/", label: "Command" },
  { to: "/arbitrage", label: "Arbitrage" },
  { to: "/router", label: "Router" },
  { to: "/studio", label: "Studio" },
  { to: "/risk", label: "Risk" },
  { to: "/analytics/institutional", label: "Analytics" },
  { to: "/venues", label: "Venues" },
  { to: "/settings/webhooks", label: "Automation" },
  { to: "/vaults", label: "Vaults" },
  { to: "/reports", label: "Reports" },
  { to: "/reconciliation", label: "Recon" },
  { to: "/tax", label: "Tax" },
  { to: "/profile", label: "Profile" },
  { to: "/settings/organization", label: "Team" },
] as const;

export function AppHeader() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const signOut = async () => {
    await supabase.auth.signOut();
    qc.clear();
    navigate({ to: "/auth" });
  };
  return (
    <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
      <FeedManager />
      <div className="mx-auto flex min-h-11 max-w-[1600px] flex-wrap items-center gap-3 px-4 py-2">
        <Link to="/" className="flex items-center gap-2 font-mono text-sm font-bold tracking-tight">
          <span className="grid h-5 w-5 place-items-center rounded-sm bg-primary text-[11px] text-primary-foreground">P</span>
          POLYBASE
        </Link>
        <nav className="order-3 flex w-full min-w-0 flex-wrap gap-1 lg:order-none lg:w-auto lg:flex-1">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} activeOptions={{ exact: true }}
              className="rounded-sm px-2.5 py-1 font-mono text-xs text-muted-foreground hover:text-foreground data-[status=active]:bg-accent data-[status=active]:text-foreground">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-4">
          <CommandPalette />
          <div className="hidden items-center gap-3 font-mono text-[11px] md:flex">
            <FeedStatus />
          </div>
          <Link to="/leaderboard" search={{ sort: "roi" }} className="font-mono text-[11px] text-muted-foreground hover:text-foreground">Leaderboard</Link>
          <Link to="/venues" className="flex items-center gap-1 rounded-sm border px-2 py-1 font-mono text-[11px] hover:bg-accent">
            <Plus className="h-3 w-3" /> Add Venue
          </Link>
          <Button variant="ghost" size="icon" onClick={signOut} aria-label="Sign out" title="Sign out" className="size-6 text-muted-foreground"><LogOut /></Button>
        </div>
      </div>
    </header>
  );
}

export function VenueBadge({ venue }: { venue: "Polymarket" | "Kalshi" }) {
  return venue === "Polymarket" ? (
    <span className="rounded-sm border border-poly/40 bg-poly/10 px-1.5 py-px font-mono text-[10px] text-poly">POLY</span>
  ) : (
    <span className="rounded-sm border border-kalshi/40 bg-kalshi/10 px-1.5 py-px font-mono text-[10px] text-kalshi">KALSHI</span>
  );
}

export function Pnl({ v, className = "" }: { v: number; className?: string }) {
  const s = Math.abs(v).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  return <span className={`num ${v >= 0 ? "text-gain" : "text-loss"} ${className}`}>{v >= 0 ? "+" : "−"}{s}</span>;
}

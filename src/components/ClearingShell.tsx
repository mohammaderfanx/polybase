import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
export function ClearingShell({ title, label, children, actions }: { title: string; label: string; children: ReactNode; actions?: ReactNode }) {
  return <main className="mx-auto max-w-[1600px] space-y-6 p-4 md:p-6">
    <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-5">
      <div><div className="mb-2 flex items-center gap-2 font-mono text-[10px] text-muted-foreground"><ShieldCheck className="size-3.5 text-primary" /> INSTITUTIONAL / {label} <span className="text-warn">· READ ONLY</span></div><h1 className="text-2xl font-semibold">{title}</h1></div>{actions}
    </div>
    <nav className="flex flex-wrap gap-5 border-b pb-3 font-mono text-xs">{([{ to: "/otc", name: "Block RFQs" }, { to: "/treasury", name: "Capital velocity" }, { to: "/developers", name: "Developers" }] as const).map((n) => <Link key={n.to} to={n.to} className="text-muted-foreground hover:text-foreground data-[status=active]:text-primary">{n.name}</Link>)}</nav>
    {children}
  </main>;
}
export function WorkspaceSelect({ orgs, value, onChange }: { orgs: { id: string; name: string }[]; value: string; onChange: (id: string) => void }) {
  return <Select value={value} onValueChange={onChange}><SelectTrigger className="w-full sm:w-64" aria-label="Institutional workspace"><SelectValue placeholder="Select workspace" /></SelectTrigger><SelectContent>{orgs.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}</SelectContent></Select>;
}
export function ClearingMetric({ label, value, positive = false }: { label: string; value: string; positive?: boolean }) {
  return <div className="min-w-0"><div className="label-caps mb-2">{label}</div><div className={`num break-words text-xl font-semibold ${positive ? "text-gain" : "text-foreground"}`}>{value}</div></div>;
}
export function downloadJson(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}

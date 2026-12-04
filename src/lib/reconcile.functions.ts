import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Manual run for the signed-in user's own accounts; limited to once per 10 minutes. */
export const runReconciliation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const since = new Date(Date.now() - 600_000).toISOString();
    const { data: recent } = await context.supabase.from("reconciliation_runs").select("id").eq("trigger", "manual").gte("ran_at", since).limit(1);
    if (recent?.length) return { ok: false as const, error: "A check ran in the last 10 minutes — try again shortly." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { reconcileAccounts } = await import("./reconcile.server");
    return { ok: true as const, ...(await reconcileAccounts(supabaseAdmin, { userId: context.userId, trigger: "manual" })) };
  });

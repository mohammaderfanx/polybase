import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/** Nightly: compares every account's stored positions with the venue's own records and logs discrepancies. */
export const Route = createFileRoute("/api/public/hooks/reconcile")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { reconcileAccounts } = await import("@/lib/reconcile.server");
        return Response.json(await reconcileAccounts(supabaseAdmin, { trigger: "nightly" }));
      },
    },
  },
});

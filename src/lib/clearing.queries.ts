import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
export const clearingContextQ = queryOptions({
  queryKey: ["clearing-context"],
  queryFn: async () => {
    const [orgs, profiles] = await Promise.all([
      supabase.from("organizations").select("id,name").order("name").limit(100),
      supabase.from("venue_jurisdiction_profiles").select("*").order("updated_at", { ascending: false }).limit(100),
    ]);
    if (orgs.error || profiles.error) throw new Error("Workspace eligibility could not load");
    return { orgs: orgs.data ?? [], profiles: profiles.data ?? [] };
  },
});

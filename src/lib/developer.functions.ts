import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { sha256 } from "./clearing";
const appInput = z.object({ organizationId: z.string().uuid(), name: z.string().trim().min(1).max(80), scopes: z.array(z.enum(["read:models", "simulate:sor"])).min(1).max(2), rpm: z.number().int().min(1).max(1200) });
export const createDeveloperApp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((d) => appInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("is_org_admin", { _org: data.organizationId, _user: context.userId });
    if (roleError || !allowed) throw new Error("Only workspace owners and administrators can issue keys");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const key = `pb_live_${Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("")}`;
    const { data: app, error } = await db.from("developer_api_apps").insert({ organization_id: data.organizationId, app_name: data.name, client_id: crypto.randomUUID(), scopes: data.scopes, rate_limit_rpm: data.rpm }).select("id").single();
    if (error || !app) throw new Error("App could not be created");
    const { error: keyError } = await db.from("developer_api_keys").insert({ app_id: app.id, key_hash: await sha256(key) });
    if (keyError) { await db.from("developer_api_apps").delete().eq("id", app.id); throw new Error("Key could not be issued"); }
    return { appId: app.id, key };
  });
export const revokeDeveloperApp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((d) => z.object({ appId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: app, error } = await context.supabase.from("developer_api_apps").select("id,organization_id").eq("id", data.appId).single();
    if (error || !app) throw new Error("App not found or access denied");
    const { data: allowed } = await context.supabase.rpc("is_org_admin", { _org: app.organization_id, _user: context.userId });
    if (!allowed) throw new Error("Administrator required");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { error: revokeError } = await db.from("developer_api_keys").update({ revoked_at: new Date().toISOString() }).eq("app_id", data.appId);
    if (revokeError) throw new Error("Key could not be revoked");
    return { ok: true };
  });
export const listDeveloperApps = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((d) => z.object({ organizationId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed } = await context.supabase.rpc("is_org_admin", { _org: data.organizationId, _user: context.userId });
    if (!allowed) throw new Error("Administrator required");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: apps, error } = await db.from("developer_api_apps").select("id,app_name,client_id,scopes,rate_limit_rpm,created_at,developer_api_keys(revoked_at,expires_at)").eq("organization_id", data.organizationId).order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error("Apps could not load");
    return apps ?? [];
  });

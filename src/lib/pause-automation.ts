import { supabase } from "@/integrations/supabase/client";
/** Engage the master gate before secondary updates; a partial failure leaves automation gated. */
export async function pauseAutomation() {
  const { data, error: authError } = await supabase.auth.getUser();
  if (authError || !data.user) throw new Error("Sign in before pausing automation.");
  const userId = data.user.id;
  const { error } = await supabase.from("user_risk_thresholds").upsert({ user_id: userId, automation_killed: true });
  if (error) throw new Error("Unable to engage the emergency pause. Try again from Vaults.");
  const results = await Promise.all([
    supabase.from("copy_trading_vaults").update({ is_active: false }).eq("lead_trader_id", userId),
    supabase.from("vault_followers").update({ is_paused: true }).eq("user_id", userId),
  ]);
  return { secondaryFailed: results.some((r) => r.error) };
}
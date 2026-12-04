CREATE TABLE public.reconciliation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  account_id uuid NOT NULL,
  venue public.venue NOT NULL,
  trigger text NOT NULL DEFAULT 'nightly',
  checked integer NOT NULL DEFAULT 0,
  mismatches integer NOT NULL DEFAULT 0,
  error text,
  ran_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reconciliation_runs_user_idx ON public.reconciliation_runs (user_id, ran_at DESC);
GRANT SELECT ON public.reconciliation_runs TO authenticated;
GRANT ALL ON public.reconciliation_runs TO service_role;
ALTER TABLE public.reconciliation_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read runs" ON public.reconciliation_runs FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE TABLE public.reconciliation_discrepancies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.reconciliation_runs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  account_id uuid NOT NULL,
  venue public.venue NOT NULL,
  market_key text NOT NULL,
  market_title text NOT NULL DEFAULT '',
  outcome text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('missing_locally','missing_on_venue','size_mismatch')),
  stored_shares numeric NOT NULL DEFAULT 0,
  venue_shares numeric NOT NULL DEFAULT 0,
  detected_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX reconciliation_disc_user_idx ON public.reconciliation_discrepancies (user_id, detected_at DESC);
GRANT SELECT ON public.reconciliation_discrepancies TO authenticated;
GRANT UPDATE (resolved_at) ON public.reconciliation_discrepancies TO authenticated;
GRANT ALL ON public.reconciliation_discrepancies TO service_role;
ALTER TABLE public.reconciliation_discrepancies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read discrepancies" ON public.reconciliation_discrepancies FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Owners resolve discrepancies" ON public.reconciliation_discrepancies FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
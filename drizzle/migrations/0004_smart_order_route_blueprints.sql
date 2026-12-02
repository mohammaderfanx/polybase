CREATE TABLE public.smart_order_routes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 matched_event_id text REFERENCES public.matched_events(id),
 target_side text NOT NULL CHECK (target_side IN ('YES', 'NO')),
 total_target_shares numeric NOT NULL CHECK (total_target_shares > 0),
 poly_allocation_pct numeric NOT NULL CHECK (poly_allocation_pct BETWEEN 0 AND 100),
 kalshi_allocation_pct numeric NOT NULL CHECK (kalshi_allocation_pct BETWEEN 0 AND 100),
 expected_vwap numeric NOT NULL CHECK (expected_vwap >= 0),
 estimated_fee_savings_usd numeric,
 status text NOT NULL DEFAULT 'simulated' CHECK (status IN ('simulated', 'dispatched', 'filled', 'expired')),
 blueprint jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT route_allocations_total CHECK (abs(poly_allocation_pct + kalshi_allocation_pct - 100) < 0.00001)
);
GRANT SELECT, INSERT ON public.smart_order_routes TO authenticated;
GRANT ALL ON public.smart_order_routes TO service_role;
ALTER TABLE public.smart_order_routes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read route simulations" ON public.smart_order_routes FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owners save simulations only" ON public.smart_order_routes FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND status = 'simulated' AND blueprint->>'status' = 'simulated');
CREATE INDEX smart_order_routes_user_created_idx ON public.smart_order_routes (user_id, created_at DESC);
CREATE INDEX smart_order_routes_event_idx ON public.smart_order_routes (matched_event_id);
COMMENT ON TABLE public.smart_order_routes IS 'Immutable read-only routing blueprints. The app never dispatches orders or marks fills.';
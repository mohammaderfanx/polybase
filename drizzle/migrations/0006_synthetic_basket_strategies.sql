CREATE TABLE public.synthetic_basket_strategies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 2000),
  constituents jsonb NOT NULL CHECK (jsonb_typeof(constituents) = 'array' AND jsonb_array_length(constituents) BETWEEN 1 AND 8),
  implied_correlation_score numeric NOT NULL DEFAULT 0 CHECK (implied_correlation_score >= 0 AND implied_correlation_score <= 0.95),
  composite_yield_pct numeric CHECK (composite_yield_pct IS NULL OR (composite_yield_pct > -1000000 AND composite_yield_pct < 1000000)),
  is_public_template boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.synthetic_basket_strategies TO authenticated;
GRANT SELECT ON public.synthetic_basket_strategies TO anon;
GRANT ALL ON public.synthetic_basket_strategies TO service_role;
ALTER TABLE public.synthetic_basket_strategies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Creators and template visitors read baskets" ON public.synthetic_basket_strategies FOR SELECT TO authenticated USING (creator_id = (select auth.uid()) OR is_public_template);
CREATE POLICY "Anyone reads public templates" ON public.synthetic_basket_strategies FOR SELECT TO anon USING (is_public_template);
CREATE POLICY "Creators save baskets" ON public.synthetic_basket_strategies FOR INSERT TO authenticated WITH CHECK (creator_id = (select auth.uid()));
CREATE POLICY "Creators update baskets" ON public.synthetic_basket_strategies FOR UPDATE TO authenticated USING (creator_id = (select auth.uid())) WITH CHECK (creator_id = (select auth.uid()));
CREATE POLICY "Creators delete baskets" ON public.synthetic_basket_strategies FOR DELETE TO authenticated USING (creator_id = (select auth.uid()));
CREATE INDEX synthetic_baskets_creator_created_idx ON public.synthetic_basket_strategies (creator_id, created_at DESC);
CREATE INDEX synthetic_baskets_public_created_idx ON public.synthetic_basket_strategies (created_at DESC) WHERE is_public_template;
COMMENT ON TABLE public.synthetic_basket_strategies IS 'Read-only synthetic payoff simulations. Constituents and blueprints never dispatch orders or represent executed trades.';
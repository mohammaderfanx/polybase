CREATE OR REPLACE FUNCTION public.validate_synthetic_basket_legs() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE leg jsonb; weight_total numeric := 0;
BEGIN
  FOR leg IN SELECT value FROM jsonb_array_elements(NEW.constituents) LOOP
    IF jsonb_typeof(leg) <> 'object' OR NOT (leg ?& ARRAY['id','matchedEventId','eventName','venue','side','weightPct','entryPrice','probability']) THEN
      RAISE EXCEPTION 'Each basket leg must include its market, venue, outcome, weight, entry price and probability';
    END IF;
    IF jsonb_typeof(leg->'weightPct') <> 'number' OR jsonb_typeof(leg->'entryPrice') <> 'number' OR jsonb_typeof(leg->'probability') <> 'number' THEN RAISE EXCEPTION 'Basket leg numbers must be numeric'; END IF;
    IF leg->>'venue' NOT IN ('Polymarket','Kalshi') OR leg->>'side' NOT IN ('YES','NO') OR (leg->>'weightPct')::numeric <= 0 OR (leg->>'weightPct')::numeric > 100 OR (leg->>'entryPrice')::numeric <= 0 OR (leg->>'entryPrice')::numeric >= 1 OR (leg->>'probability')::numeric < 0 OR (leg->>'probability')::numeric > 1 THEN RAISE EXCEPTION 'Invalid basket leg values'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.matched_events WHERE id = leg->>'matchedEventId') THEN RAISE EXCEPTION 'Basket market does not exist'; END IF;
    weight_total := weight_total + (leg->>'weightPct')::numeric;
  END LOOP;
  IF abs(weight_total - 100) > 0.01 THEN RAISE EXCEPTION 'Basket weights must total 100 percent'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER validate_synthetic_basket_legs BEFORE INSERT OR UPDATE ON public.synthetic_basket_strategies FOR EACH ROW EXECUTE FUNCTION public.validate_synthetic_basket_legs();
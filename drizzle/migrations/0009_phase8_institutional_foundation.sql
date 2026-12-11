CREATE TYPE public.entity_jurisdiction AS ENUM ('US_DOMESTIC','EU_EEA','UK','APAC_NON_RESTRICTED','OFFSHORE');
CREATE TYPE public.rfq_side AS ENUM ('YES','NO');
CREATE TYPE public.settlement_rail AS ENUM ('Polygon_pUSD','Kalshi_DCO','Atomic_Escrow');
CREATE TYPE public.rfq_status AS ENUM ('open','matched','settled','expired');
CREATE TABLE public.venue_jurisdiction_profiles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL UNIQUE REFERENCES public.organizations(id), entity_jurisdiction public.entity_jurisdiction NOT NULL,
 eligible_venues jsonb NOT NULL DEFAULT '[]', blocked_categories jsonb NOT NULL DEFAULT '[]', kyc_tier_verified boolean NOT NULL DEFAULT false,
 verification_reference text, verification_expires_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(jsonb_typeof(eligible_venues)='array' AND jsonb_typeof(blocked_categories)='array')
);
GRANT SELECT ON public.venue_jurisdiction_profiles TO authenticated;
GRANT INSERT(organization_id,entity_jurisdiction), UPDATE(entity_jurisdiction) ON public.venue_jurisdiction_profiles TO authenticated;
GRANT ALL ON public.venue_jurisdiction_profiles TO service_role;
ALTER TABLE public.venue_jurisdiction_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY jurisdiction_read ON public.venue_jurisdiction_profiles FOR SELECT TO authenticated USING ((select public.org_role_of(organization_id,(select auth.uid()))) IS NOT NULL);
CREATE POLICY jurisdiction_insert ON public.venue_jurisdiction_profiles FOR INSERT TO authenticated WITH CHECK ((select public.is_org_admin(organization_id,(select auth.uid()))));
CREATE POLICY jurisdiction_update ON public.venue_jurisdiction_profiles FOR UPDATE TO authenticated USING ((select public.is_org_admin(organization_id,(select auth.uid())))) WITH CHECK ((select public.is_org_admin(organization_id,(select auth.uid()))));
CREATE FUNCTION public.invalidate_jurisdiction_verification() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF TG_OP='UPDATE' AND NEW.entity_jurisdiction IS DISTINCT FROM OLD.entity_jurisdiction THEN NEW.kyc_tier_verified=false; NEW.eligible_venues='[]'; NEW.verification_reference=NULL; NEW.verification_expires_at=NULL; END IF; NEW.updated_at=now(); RETURN NEW; END $$;
CREATE TRIGGER invalidate_jurisdiction BEFORE UPDATE ON public.venue_jurisdiction_profiles FOR EACH ROW EXECUTE FUNCTION public.invalidate_jurisdiction_verification();
CREATE TABLE public.otc_rfq_blocks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), maker_org_id uuid NOT NULL REFERENCES public.organizations(id), matched_event_id text NOT NULL REFERENCES public.matched_events(id),
 side public.rfq_side NOT NULL, block_size_contracts numeric NOT NULL CHECK(block_size_contracts>=1 AND block_size_contracts<=1000000000 AND block_size_contracts=trunc(block_size_contracts)),
 limit_price numeric NOT NULL CHECK(limit_price>0 AND limit_price<1), settlement_rail public.settlement_rail NOT NULL,
 expires_at timestamptz NOT NULL, status public.rfq_status NOT NULL DEFAULT 'open', is_simulated boolean NOT NULL DEFAULT true CHECK(is_simulated=true),
 anonymous boolean NOT NULL DEFAULT true, minimum_fill_contracts numeric NOT NULL DEFAULT 1 CHECK(minimum_fill_contracts>=1 AND minimum_fill_contracts<=block_size_contracts),
 created_by uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(), CHECK(status IN ('open','expired'))
);
GRANT SELECT,INSERT ON public.otc_rfq_blocks TO authenticated;
GRANT ALL ON public.otc_rfq_blocks TO service_role;
ALTER TABLE public.otc_rfq_blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY rfq_read ON public.otc_rfq_blocks FOR SELECT TO authenticated USING ((select public.org_role_of(maker_org_id,(select auth.uid()))) IS NOT NULL);
CREATE POLICY rfq_insert ON public.otc_rfq_blocks FOR INSERT TO authenticated WITH CHECK (created_by=(select auth.uid()) AND (select public.org_role_of(maker_org_id,(select auth.uid()))) IN ('owner','admin','trader'));
CREATE INDEX rfq_org_time ON public.otc_rfq_blocks(maker_org_id,created_at DESC);
CREATE INDEX rfq_event ON public.otc_rfq_blocks(matched_event_id);
CREATE INDEX rfq_actor ON public.otc_rfq_blocks(created_by);
CREATE FUNCTION public.validate_indicative_rfq() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF NEW.expires_at<=now() OR NEW.expires_at>now()+interval '7 days' THEN RAISE EXCEPTION 'RFQs must expire within seven days and in the future'; END IF; IF NEW.status<>'open' THEN RAISE EXCEPTION 'New RFQs must be open'; END IF; RETURN NEW; END $$;
CREATE TRIGGER validate_rfq BEFORE INSERT ON public.otc_rfq_blocks FOR EACH ROW EXECUTE FUNCTION public.validate_indicative_rfq();
CREATE TABLE public.clearing_audit_ledger (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES public.organizations(id), sequence bigint NOT NULL,
 record_text text NOT NULL, previous_hash text NOT NULL, record_hash text NOT NULL, timestamp timestamptz NOT NULL DEFAULT now(), UNIQUE(organization_id,sequence)
);
GRANT SELECT ON public.clearing_audit_ledger TO authenticated;
GRANT SELECT,INSERT ON public.clearing_audit_ledger TO service_role;
ALTER TABLE public.clearing_audit_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY clearing_read ON public.clearing_audit_ledger FOR SELECT TO authenticated USING ((select public.org_role_of(organization_id,(select auth.uid()))) IS NOT NULL);
CREATE FUNCTION public.prevent_clearing_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Clearing audit records are append-only'; END $$;
CREATE TRIGGER clearing_immutable BEFORE UPDATE OR DELETE ON public.clearing_audit_ledger FOR EACH ROW EXECUTE FUNCTION public.prevent_clearing_mutation();
CREATE FUNCTION public.record_indicative_rfq() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE prev text; seq bigint; body text; BEGIN
 PERFORM 1 FROM public.organizations WHERE id=NEW.maker_org_id FOR UPDATE;
 SELECT record_hash,sequence INTO prev,seq FROM public.clearing_audit_ledger WHERE organization_id=NEW.maker_org_id ORDER BY sequence DESC LIMIT 1;
 prev=coalesce(prev,repeat('0',64)); seq=coalesce(seq,0)+1;
 body=jsonb_build_object('type','INDICATIVE_RFQ_CREATED','rfq',to_jsonb(NEW),'timestamp',NEW.created_at,'sequence',seq)::text;
 INSERT INTO public.clearing_audit_ledger(organization_id,sequence,record_text,previous_hash,record_hash,timestamp) VALUES(NEW.maker_org_id,seq,body,prev,encode(sha256(convert_to(prev||body,'UTF8')),'hex'),NEW.created_at);
 RETURN NEW; END $$;
REVOKE EXECUTE ON FUNCTION public.record_indicative_rfq() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER rfq_audit AFTER INSERT ON public.otc_rfq_blocks FOR EACH ROW EXECUTE FUNCTION public.record_indicative_rfq();
CREATE TABLE public.developer_api_apps (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES public.organizations(id), app_name text NOT NULL CHECK(length(app_name) BETWEEN 1 AND 80),
 client_id text NOT NULL UNIQUE, scopes jsonb NOT NULL DEFAULT '["read:models"]', rate_limit_rpm integer NOT NULL DEFAULT 1200 CHECK(rate_limit_rpm BETWEEN 1 AND 1200),
 created_at timestamptz NOT NULL DEFAULT now(), CHECK(scopes <@ '["read:models","simulate:sor"]'::jsonb AND jsonb_typeof(scopes)='array')
);
GRANT SELECT ON public.developer_api_apps TO authenticated;
GRANT ALL ON public.developer_api_apps TO service_role;
ALTER TABLE public.developer_api_apps ENABLE ROW LEVEL SECURITY;
CREATE POLICY apps_read ON public.developer_api_apps FOR SELECT TO authenticated USING ((select public.is_org_admin(organization_id,(select auth.uid()))));
CREATE INDEX apps_org ON public.developer_api_apps(organization_id,created_at DESC);
CREATE TABLE public.developer_api_keys (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), app_id uuid NOT NULL UNIQUE REFERENCES public.developer_api_apps(id), key_hash text NOT NULL UNIQUE,
 revoked_at timestamptz, expires_at timestamptz NOT NULL DEFAULT now()+interval '90 days', window_start timestamptz NOT NULL DEFAULT now(), window_count integer NOT NULL DEFAULT 0
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.developer_api_keys TO service_role;
ALTER TABLE public.developer_api_keys ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.consume_developer_key(_hash text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE k public.developer_api_keys; a public.developer_api_apps; BEGIN
 SELECT * INTO k FROM public.developer_api_keys WHERE key_hash=_hash FOR UPDATE;
 IF NOT FOUND OR k.revoked_at IS NOT NULL OR k.expires_at<=now() THEN RETURN jsonb_build_object('error','unauthorized'); END IF;
 SELECT * INTO a FROM public.developer_api_apps WHERE id=k.app_id;
 IF k.window_start<=now()-interval '1 minute' THEN k.window_count=0; k.window_start=now(); END IF;
 IF k.window_count>=a.rate_limit_rpm THEN RETURN jsonb_build_object('error','rate_limited'); END IF;
 UPDATE public.developer_api_keys SET window_count=k.window_count+1,window_start=k.window_start WHERE id=k.id;
 RETURN jsonb_build_object('organization_id',a.organization_id,'scopes',a.scopes); END $$;
REVOKE EXECUTE ON FUNCTION public.consume_developer_key(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.consume_developer_key(text) TO service_role;
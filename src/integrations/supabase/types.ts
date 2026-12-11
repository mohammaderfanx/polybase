export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      arbitrage_opportunities: {
        Row: {
          detected_at: string
          direction: string
          gross_spread_pct: number
          id: string
          kalshi_price_yes: number
          liquidity_at_spread_usd: number
          matched_event_id: string
          net_spread_pct: number
          poly_price_yes: number
        }
        ComputedFields: never
        Insert: {
          detected_at?: string
          direction?: string
          gross_spread_pct?: number
          id?: string
          kalshi_price_yes?: number
          liquidity_at_spread_usd?: number
          matched_event_id: string
          net_spread_pct?: number
          poly_price_yes?: number
        }
        Update: {
          detected_at?: string
          direction?: string
          gross_spread_pct?: number
          id?: string
          kalshi_price_yes?: number
          liquidity_at_spread_usd?: number
          matched_event_id?: string
          net_spread_pct?: number
          poly_price_yes?: number
        }
        Relationships: [
          {
            foreignKeyName: "arbitrage_opportunities_matched_event_id_fkey"
            columns: ["matched_event_id"]
            isOneToOne: false
            referencedRelation: "matched_events"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_telemetry_logs: {
        Row: {
          action_type: string
          actor_id: string
          id: string
          ip_address: string
          metadata: NonNullable<Json>
          organization_id: string
          timestamp: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          actor_id: string
          id?: string
          ip_address?: string
          metadata?: NonNullable<Json>
          organization_id: string
          timestamp?: string
        }
        Update: {
          action_type?: string
          actor_id?: string
          id?: string
          ip_address?: string
          metadata?: NonNullable<Json>
          organization_id?: string
          timestamp?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_telemetry_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      clearing_audit_ledger: {
        Row: {
          id: string
          organization_id: string
          previous_hash: string
          record_hash: string
          record_text: string
          sequence: number
          timestamp: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          organization_id: string
          previous_hash: string
          record_hash: string
          record_text: string
          sequence: number
          timestamp?: string
        }
        Update: {
          id?: string
          organization_id?: string
          previous_hash?: string
          record_hash?: string
          record_text?: string
          sequence?: number
          timestamp?: string
        }
        Relationships: [
          {
            foreignKeyName: "clearing_audit_ledger_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      copy_trading_vaults: {
        Row: {
          auto_hedge_enabled: boolean
          created_at: string
          id: string
          is_active: boolean
          lead_account_id: string | null
          lead_trader_id: string
          max_slippage_tolerance_pct: number
          name: string
          organization_id: string | null
          target_allocation_usd: number
        }
        ComputedFields: never
        Insert: {
          auto_hedge_enabled?: boolean
          created_at?: string
          id?: string
          is_active?: boolean
          lead_account_id?: string | null
          lead_trader_id: string
          max_slippage_tolerance_pct?: number
          name: string
          organization_id?: string | null
          target_allocation_usd?: number
        }
        Update: {
          auto_hedge_enabled?: boolean
          created_at?: string
          id?: string
          is_active?: boolean
          lead_account_id?: string | null
          lead_trader_id?: string
          max_slippage_tolerance_pct?: number
          name?: string
          organization_id?: string | null
          target_allocation_usd?: number
        }
        Relationships: [
          {
            foreignKeyName: "copy_trading_vaults_lead_account_id_fkey"
            columns: ["lead_account_id"]
            isOneToOne: false
            referencedRelation: "venue_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "copy_trading_vaults_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      developer_api_apps: {
        Row: {
          app_name: string
          client_id: string
          created_at: string
          id: string
          organization_id: string
          rate_limit_rpm: number
          scopes: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          app_name: string
          client_id: string
          created_at?: string
          id?: string
          organization_id: string
          rate_limit_rpm?: number
          scopes?: NonNullable<Json>
        }
        Update: {
          app_name?: string
          client_id?: string
          created_at?: string
          id?: string
          organization_id?: string
          rate_limit_rpm?: number
          scopes?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "developer_api_apps_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      developer_api_keys: {
        Row: {
          app_id: string
          expires_at: string
          id: string
          key_hash: string
          revoked_at: string | null
          window_count: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          app_id: string
          expires_at?: string
          id?: string
          key_hash: string
          revoked_at?: string | null
          window_count?: number
          window_start?: string
        }
        Update: {
          app_id?: string
          expires_at?: string
          id?: string
          key_hash?: string
          revoked_at?: string | null
          window_count?: number
          window_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "developer_api_keys_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: true
            referencedRelation: "developer_api_apps"
            referencedColumns: ["id"]
          },
        ]
      }
      execution_logs: {
        Row: {
          created_at: string
          event_type: Database["public"]["Enums"]["execution_event_type"]
          id: string
          payload: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: Database["public"]["Enums"]["execution_event_type"]
          id?: string
          payload?: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          event_type?: Database["public"]["Enums"]["execution_event_type"]
          id?: string
          payload?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      execution_webhooks: {
        Row: {
          created_at: string
          dry_run: boolean
          event_trigger: Database["public"]["Enums"]["webhook_trigger"]
          id: string
          is_active: boolean
          name: string
          secret_hint: string
          secret_key_hash: string
          target_url: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dry_run?: boolean
          event_trigger: Database["public"]["Enums"]["webhook_trigger"]
          id?: string
          is_active?: boolean
          name?: string
          secret_hint?: string
          secret_key_hash: string
          target_url: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dry_run?: boolean
          event_trigger?: Database["public"]["Enums"]["webhook_trigger"]
          id?: string
          is_active?: boolean
          name?: string
          secret_hint?: string
          secret_key_hash?: string
          target_url?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      historical_snapshots: {
        Row: {
          id: string
          net_fees_usd: number
          realized_pnl_usd: number
          timestamp: string
          total_equity_usd: number
          unrealized_pnl_usd: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          net_fees_usd?: number
          realized_pnl_usd?: number
          timestamp?: string
          total_equity_usd?: number
          unrealized_pnl_usd?: number
          user_id: string
        }
        Update: {
          id?: string
          net_fees_usd?: number
          realized_pnl_usd?: number
          timestamp?: string
          total_equity_usd?: number
          unrealized_pnl_usd?: number
          user_id?: string
        }
        Relationships: []
      }
      matched_events: {
        Row: {
          category: Database["public"]["Enums"]["market_category"]
          created_at: string
          event_name: string
          id: string
          kalshi_ticker: string | null
          normalized_outcomes_map: NonNullable<Json>
          polymarket_condition_id: string | null
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["market_category"]
          created_at?: string
          event_name: string
          id: string
          kalshi_ticker?: string | null
          normalized_outcomes_map?: NonNullable<Json>
          polymarket_condition_id?: string | null
        }
        Update: {
          category?: Database["public"]["Enums"]["market_category"]
          created_at?: string
          event_name?: string
          id?: string
          kalshi_ticker?: string | null
          normalized_outcomes_map?: NonNullable<Json>
          polymarket_condition_id?: string | null
        }
        Relationships: []
      }
      org_account_assignments: {
        Row: {
          added_by: string
          assigned_to: string | null
          created_at: string
          id: string
          label: string
          organization_id: string
          venue: Database["public"]["Enums"]["venue"]
          venue_account_id: string
        }
        ComputedFields: never
        Insert: {
          added_by: string
          assigned_to?: string | null
          created_at?: string
          id?: string
          label: string
          organization_id: string
          venue: Database["public"]["Enums"]["venue"]
          venue_account_id: string
        }
        Update: {
          added_by?: string
          assigned_to?: string | null
          created_at?: string
          id?: string
          label?: string
          organization_id?: string
          venue?: Database["public"]["Enums"]["venue"]
          venue_account_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_account_assignments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_account_assignments_venue_account_id_fkey"
            columns: ["venue_account_id"]
            isOneToOne: false
            referencedRelation: "venue_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_invites: {
        Row: {
          created_at: string
          email: string
          id: string
          invited_by: string
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          venue_permissions: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          invited_by: string
          organization_id: string
          role?: Database["public"]["Enums"]["org_role"]
          venue_permissions?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          invited_by?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          venue_permissions?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "organization_invites_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          email: string
          id: string
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          user_id: string
          venue_permissions: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          id?: string
          organization_id: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id: string
          venue_permissions?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id?: string
          venue_permissions?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_risk_limits: {
        Row: {
          max_concentration_pct: number
          max_drawdown_pct: number
          organization_id: string
          revision: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          max_concentration_pct?: number
          max_drawdown_pct?: number
          organization_id: string
          revision?: number
          updated_at?: string
        }
        Update: {
          max_concentration_pct?: number
          max_drawdown_pct?: number
          organization_id?: string
          revision?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_risk_limits_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          id: string
          name: string
          plan_tier: Database["public"]["Enums"]["plan_tier"]
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          plan_tier?: Database["public"]["Enums"]["plan_tier"]
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          plan_tier?: Database["public"]["Enums"]["plan_tier"]
          slug?: string
        }
        Relationships: []
      }
      otc_rfq_blocks: {
        Row: {
          anonymous: boolean
          block_size_contracts: number
          created_at: string
          created_by: string
          expires_at: string
          id: string
          is_simulated: boolean
          limit_price: number
          maker_org_id: string
          matched_event_id: string
          minimum_fill_contracts: number
          settlement_rail: Database["public"]["Enums"]["settlement_rail"]
          side: Database["public"]["Enums"]["rfq_side"]
          status: Database["public"]["Enums"]["rfq_status"]
        }
        ComputedFields: never
        Insert: {
          anonymous?: boolean
          block_size_contracts: number
          created_at?: string
          created_by?: string
          expires_at: string
          id?: string
          is_simulated?: boolean
          limit_price: number
          maker_org_id: string
          matched_event_id: string
          minimum_fill_contracts?: number
          settlement_rail: Database["public"]["Enums"]["settlement_rail"]
          side: Database["public"]["Enums"]["rfq_side"]
          status?: Database["public"]["Enums"]["rfq_status"]
        }
        Update: {
          anonymous?: boolean
          block_size_contracts?: number
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          is_simulated?: boolean
          limit_price?: number
          maker_org_id?: string
          matched_event_id?: string
          minimum_fill_contracts?: number
          settlement_rail?: Database["public"]["Enums"]["settlement_rail"]
          side?: Database["public"]["Enums"]["rfq_side"]
          status?: Database["public"]["Enums"]["rfq_status"]
        }
        Relationships: [
          {
            foreignKeyName: "otc_rfq_blocks_maker_org_id_fkey"
            columns: ["maker_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "otc_rfq_blocks_matched_event_id_fkey"
            columns: ["matched_event_id"]
            isOneToOne: false
            referencedRelation: "matched_events"
            referencedColumns: ["id"]
          },
        ]
      }
      positions: {
        Row: {
          account_id: string
          avg_buy_price: number
          current_price: number
          fees_paid: number
          id: string
          market_key: string
          market_title: string
          matched_event_id: string | null
          outcome: string
          realized_pnl: number
          settlement_date: string | null
          shares: number
          updated_at: string
          user_id: string
          venue: Database["public"]["Enums"]["venue"]
        }
        ComputedFields: never
        Insert: {
          account_id: string
          avg_buy_price?: number
          current_price?: number
          fees_paid?: number
          id?: string
          market_key: string
          market_title: string
          matched_event_id?: string | null
          outcome: string
          realized_pnl?: number
          settlement_date?: string | null
          shares?: number
          updated_at?: string
          user_id: string
          venue: Database["public"]["Enums"]["venue"]
        }
        Update: {
          account_id?: string
          avg_buy_price?: number
          current_price?: number
          fees_paid?: number
          id?: string
          market_key?: string
          market_title?: string
          matched_event_id?: string | null
          outcome?: string
          realized_pnl?: number
          settlement_date?: string | null
          shares?: number
          updated_at?: string
          user_id?: string
          venue?: Database["public"]["Enums"]["venue"]
        }
        Relationships: [
          {
            foreignKeyName: "positions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "venue_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_matched_event_id_fkey"
            columns: ["matched_event_id"]
            isOneToOne: false
            referencedRelation: "matched_events"
            referencedColumns: ["id"]
          },
        ]
      }
      proof_keys: {
        Row: {
          created_at: string
          id: number
          private_jwk: NonNullable<Json>
          public_jwk: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          private_jwk: NonNullable<Json>
          public_jwk: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: number
          private_jwk?: NonNullable<Json>
          public_jwk?: NonNullable<Json>
        }
        Relationships: []
      }
      public_portfolios: {
        Row: {
          created_at: string
          display_name: string
          handle: string
          hide_absolute_values: boolean
          holdings: NonNullable<Json>
          id: string
          is_public: boolean
          net_pnl_usd: number | null
          proof_payload: string | null
          proof_signature: string | null
          sharpe_ratio: number | null
          show_holdings: boolean
          show_roi: boolean
          total_roi_pct: number | null
          total_volume_usd: number | null
          user_id: string
          verified_at: string | null
          win_rate_pct: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          handle: string
          hide_absolute_values?: boolean
          holdings?: NonNullable<Json>
          id?: string
          is_public?: boolean
          net_pnl_usd?: number | null
          proof_payload?: string | null
          proof_signature?: string | null
          sharpe_ratio?: number | null
          show_holdings?: boolean
          show_roi?: boolean
          total_roi_pct?: number | null
          total_volume_usd?: number | null
          user_id: string
          verified_at?: string | null
          win_rate_pct?: number | null
        }
        Update: {
          created_at?: string
          display_name?: string
          handle?: string
          hide_absolute_values?: boolean
          holdings?: NonNullable<Json>
          id?: string
          is_public?: boolean
          net_pnl_usd?: number | null
          proof_payload?: string | null
          proof_signature?: string | null
          sharpe_ratio?: number | null
          show_holdings?: boolean
          show_roi?: boolean
          total_roi_pct?: number | null
          total_volume_usd?: number | null
          user_id?: string
          verified_at?: string | null
          win_rate_pct?: number | null
        }
        Relationships: []
      }
      reconciliation_discrepancies: {
        Row: {
          account_id: string
          detected_at: string
          id: string
          kind: string
          market_key: string
          market_title: string
          outcome: string
          resolved_at: string | null
          run_id: string
          stored_shares: number
          user_id: string
          venue: Database["public"]["Enums"]["venue"]
          venue_shares: number
        }
        ComputedFields: never
        Insert: {
          account_id: string
          detected_at?: string
          id?: string
          kind: string
          market_key: string
          market_title?: string
          outcome: string
          resolved_at?: string | null
          run_id: string
          stored_shares?: number
          user_id: string
          venue: Database["public"]["Enums"]["venue"]
          venue_shares?: number
        }
        Update: {
          account_id?: string
          detected_at?: string
          id?: string
          kind?: string
          market_key?: string
          market_title?: string
          outcome?: string
          resolved_at?: string | null
          run_id?: string
          stored_shares?: number
          user_id?: string
          venue?: Database["public"]["Enums"]["venue"]
          venue_shares?: number
        }
        Relationships: [
          {
            foreignKeyName: "reconciliation_discrepancies_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "reconciliation_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      reconciliation_runs: {
        Row: {
          account_id: string
          checked: number
          error: string | null
          id: string
          mismatches: number
          ran_at: string
          trigger: string
          user_id: string
          venue: Database["public"]["Enums"]["venue"]
        }
        ComputedFields: never
        Insert: {
          account_id: string
          checked?: number
          error?: string | null
          id?: string
          mismatches?: number
          ran_at?: string
          trigger?: string
          user_id: string
          venue: Database["public"]["Enums"]["venue"]
        }
        Update: {
          account_id?: string
          checked?: number
          error?: string | null
          id?: string
          mismatches?: number
          ran_at?: string
          trigger?: string
          user_id?: string
          venue?: Database["public"]["Enums"]["venue"]
        }
        Relationships: []
      }
      risk_limit_proposals: {
        Row: {
          approved_by: string | null
          base_revision: number
          created_at: string
          decided_at: string | null
          id: string
          max_concentration_pct: number
          max_drawdown_pct: number
          organization_id: string
          proposed_by: string
          reason: string
          status: string
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          base_revision: number
          created_at?: string
          decided_at?: string | null
          id?: string
          max_concentration_pct: number
          max_drawdown_pct: number
          organization_id: string
          proposed_by: string
          reason: string
          status?: string
        }
        Update: {
          approved_by?: string | null
          base_revision?: number
          created_at?: string
          decided_at?: string | null
          id?: string
          max_concentration_pct?: number
          max_drawdown_pct?: number
          organization_id?: string
          proposed_by?: string
          reason?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "risk_limit_proposals_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      risk_observations: {
        Row: {
          captured_at: string
          day: string
          equity: number
          id: string
          marks: NonNullable<Json>
          organization_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          day?: string
          equity: number
          id?: string
          marks?: NonNullable<Json>
          organization_id?: string | null
          user_id: string
        }
        Update: {
          captured_at?: string
          day?: string
          equity?: number
          id?: string
          marks?: NonNullable<Json>
          organization_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "risk_observations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      smart_order_routes: {
        Row: {
          blueprint: NonNullable<Json>
          created_at: string
          estimated_fee_savings_usd: number | null
          expected_vwap: number
          id: string
          kalshi_allocation_pct: number
          matched_event_id: string | null
          poly_allocation_pct: number
          status: string
          target_side: string
          total_target_shares: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blueprint: NonNullable<Json>
          created_at?: string
          estimated_fee_savings_usd?: number | null
          expected_vwap: number
          id?: string
          kalshi_allocation_pct: number
          matched_event_id?: string | null
          poly_allocation_pct: number
          status?: string
          target_side: string
          total_target_shares: number
          user_id?: string
        }
        Update: {
          blueprint?: NonNullable<Json>
          created_at?: string
          estimated_fee_savings_usd?: number | null
          expected_vwap?: number
          id?: string
          kalshi_allocation_pct?: number
          matched_event_id?: string | null
          poly_allocation_pct?: number
          status?: string
          target_side?: string
          total_target_shares?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "smart_order_routes_matched_event_id_fkey"
            columns: ["matched_event_id"]
            isOneToOne: false
            referencedRelation: "matched_events"
            referencedColumns: ["id"]
          },
        ]
      }
      synthetic_basket_strategies: {
        Row: {
          composite_yield_pct: number | null
          configuration: NonNullable<Json>
          constituents: NonNullable<Json>
          created_at: string
          creator_id: string
          description: string
          id: string
          implied_correlation_score: number
          is_public_template: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          composite_yield_pct?: number | null
          configuration?: NonNullable<Json>
          constituents: NonNullable<Json>
          created_at?: string
          creator_id: string
          description?: string
          id?: string
          implied_correlation_score?: number
          is_public_template?: boolean
          name: string
        }
        Update: {
          composite_yield_pct?: number | null
          configuration?: NonNullable<Json>
          constituents?: NonNullable<Json>
          created_at?: string
          creator_id?: string
          description?: string
          id?: string
          implied_correlation_score?: number
          is_public_template?: boolean
          name?: string
        }
        Relationships: []
      }
      user_fee_profiles: {
        Row: {
          custom_gas_offset_usd: number
          id: string
          kalshi_fee_tier: string
          polymarket_tier: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          custom_gas_offset_usd?: number
          id?: string
          kalshi_fee_tier?: string
          polymarket_tier?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          custom_gas_offset_usd?: number
          id?: string
          kalshi_fee_tier?: string
          polymarket_tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_risk_thresholds: {
        Row: {
          auto_alert_email: boolean
          automation_killed: boolean
          delta_imbalance_threshold_pct: number
          max_portfolio_drawdown_pct: number
          max_single_event_exposure_usd: number
          updated_at: string
          user_id: string
          webhook_url: string | null
        }
        ComputedFields: never
        Insert: {
          auto_alert_email?: boolean
          automation_killed?: boolean
          delta_imbalance_threshold_pct?: number
          max_portfolio_drawdown_pct?: number
          max_single_event_exposure_usd?: number
          updated_at?: string
          user_id: string
          webhook_url?: string | null
        }
        Update: {
          auto_alert_email?: boolean
          automation_killed?: boolean
          delta_imbalance_threshold_pct?: number
          max_portfolio_drawdown_pct?: number
          max_single_event_exposure_usd?: number
          updated_at?: string
          user_id?: string
          webhook_url?: string | null
        }
        Relationships: []
      }
      vault_followers: {
        Row: {
          available_margin_usd: number
          created_at: string
          fee_tier: string
          id: string
          is_paused: boolean
          label: string
          max_contracts_per_market: number
          user_id: string
          vault_id: string
          venue: Database["public"]["Enums"]["venue"]
          venue_account_id: string | null
        }
        ComputedFields: never
        Insert: {
          available_margin_usd?: number
          created_at?: string
          fee_tier?: string
          id?: string
          is_paused?: boolean
          label: string
          max_contracts_per_market?: number
          user_id: string
          vault_id: string
          venue: Database["public"]["Enums"]["venue"]
          venue_account_id?: string | null
        }
        Update: {
          available_margin_usd?: number
          created_at?: string
          fee_tier?: string
          id?: string
          is_paused?: boolean
          label?: string
          max_contracts_per_market?: number
          user_id?: string
          vault_id?: string
          venue?: Database["public"]["Enums"]["venue"]
          venue_account_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vault_followers_vault_id_fkey"
            columns: ["vault_id"]
            isOneToOne: false
            referencedRelation: "copy_trading_vaults"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vault_followers_venue_account_id_fkey"
            columns: ["venue_account_id"]
            isOneToOne: false
            referencedRelation: "venue_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_accounts: {
        Row: {
          created_at: string
          id: string
          identifier: string
          last_error: string | null
          last_synced_at: string | null
          status: string
          user_id: string
          venue: Database["public"]["Enums"]["venue"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          identifier: string
          last_error?: string | null
          last_synced_at?: string | null
          status?: string
          user_id: string
          venue: Database["public"]["Enums"]["venue"]
        }
        Update: {
          created_at?: string
          id?: string
          identifier?: string
          last_error?: string | null
          last_synced_at?: string | null
          status?: string
          user_id?: string
          venue?: Database["public"]["Enums"]["venue"]
        }
        Relationships: []
      }
      venue_jurisdiction_profiles: {
        Row: {
          blocked_categories: NonNullable<Json>
          eligible_venues: NonNullable<Json>
          entity_jurisdiction: Database["public"]["Enums"]["entity_jurisdiction"]
          id: string
          kyc_tier_verified: boolean
          organization_id: string
          updated_at: string
          verification_expires_at: string | null
          verification_reference: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_categories?: NonNullable<Json>
          eligible_venues?: NonNullable<Json>
          entity_jurisdiction: Database["public"]["Enums"]["entity_jurisdiction"]
          id?: string
          kyc_tier_verified?: boolean
          organization_id: string
          updated_at?: string
          verification_expires_at?: string | null
          verification_reference?: string | null
        }
        Update: {
          blocked_categories?: NonNullable<Json>
          eligible_venues?: NonNullable<Json>
          entity_jurisdiction?: Database["public"]["Enums"]["entity_jurisdiction"]
          id?: string
          kyc_tier_verified?: boolean
          organization_id?: string
          updated_at?: string
          verification_expires_at?: string | null
          verification_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "venue_jurisdiction_profiles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_deliveries: {
        Row: {
          attempts: number
          created_at: string
          event_trigger: Database["public"]["Enums"]["webhook_trigger"]
          id: string
          idempotency_key: string
          is_test: boolean
          latency_ms: number | null
          next_retry_at: string | null
          payload: NonNullable<Json>
          response_body: string | null
          response_status: number | null
          status: string
          updated_at: string
          user_id: string
          webhook_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          event_trigger: Database["public"]["Enums"]["webhook_trigger"]
          id?: string
          idempotency_key: string
          is_test?: boolean
          latency_ms?: number | null
          next_retry_at?: string | null
          payload: NonNullable<Json>
          response_body?: string | null
          response_status?: number | null
          status?: string
          updated_at?: string
          user_id: string
          webhook_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          event_trigger?: Database["public"]["Enums"]["webhook_trigger"]
          id?: string
          idempotency_key?: string
          is_test?: boolean
          latency_ms?: number | null
          next_retry_at?: string | null
          payload?: NonNullable<Json>
          response_body?: string | null
          response_status?: number | null
          status?: string
          updated_at?: string
          user_id?: string
          webhook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_deliveries_webhook_id_fkey"
            columns: ["webhook_id"]
            isOneToOne: false
            referencedRelation: "execution_webhooks"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_secrets: {
        Row: {
          secret: string
          webhook_id: string
        }
        ComputedFields: never
        Insert: {
          secret: string
          webhook_id: string
        }
        Update: {
          secret?: string
          webhook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_secrets_webhook_id_fkey"
            columns: ["webhook_id"]
            isOneToOne: true
            referencedRelation: "execution_webhooks"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_org_invite: { Args: { _invite: string }; Returns: string }
      can_read_team_risk: { Args: { _org: string }; Returns: boolean }
      capture_risk_observation: { Args: { _org?: string }; Returns: undefined }
      check_cron_token: { Args: { t: string }; Returns: boolean }
      consume_developer_key: { Args: { _hash: string }; Returns: Json }
      create_organization: {
        Args: { _name: string; _slug: string }
        Returns: string
      }
      decide_risk_limits: {
        Args: { _decision: string; _proposal: string }
        Returns: string
      }
      get_leaderboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          handle: string
          sharpe_ratio: number
          total_roi_pct: number
          total_volume_usd: number
          verified_at: string
          win_rate_pct: number
        }[]
      }
      get_public_profile: {
        Args: { _handle: string }
        Returns: {
          display_name: string
          handle: string
          hide_absolute_values: boolean
          holdings: Json
          net_pnl_usd: number
          proof_payload: string
          proof_signature: string
          public_jwk: Json
          sharpe_ratio: number
          total_roi_pct: number
          total_volume_usd: number
          verified_at: string
          win_rate_pct: number
        }[]
      }
      institutional_data: { Args: { _org?: string }; Returns: Json }
      is_org_admin: { Args: { _org: string; _user: string }; Returns: boolean }
      org_role_of: {
        Args: { _org: string; _user: string }
        Returns: Database["public"]["Enums"]["org_role"]
      }
      propose_risk_limits: {
        Args: {
          _concentration: number
          _drawdown: number
          _org: string
          _reason: string
        }
        Returns: string
      }
    }
    Enums: {
      entity_jurisdiction:
        | "US_DOMESTIC"
        | "EU_EEA"
        | "UK"
        | "APAC_NON_RESTRICTED"
        | "OFFSHORE"
      execution_event_type:
        | "sync"
        | "alert_triggered"
        | "export"
        | "rebalance_recommendation"
      market_category:
        | "Politics"
        | "Macro / Economics"
        | "Tech / AI"
        | "Pop Culture"
      org_role: "owner" | "admin" | "trader" | "view_only"
      plan_tier: "pro" | "syndicate" | "enterprise"
      rfq_side: "YES" | "NO"
      rfq_status: "open" | "matched" | "settled" | "expired"
      settlement_rail: "Polygon_pUSD" | "Kalshi_DCO" | "Atomic_Escrow"
      venue: "Polymarket" | "Kalshi"
      webhook_trigger:
        | "arb_found"
        | "delta_breach"
        | "stop_loss_hit"
        | "settlement_imminent"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      entity_jurisdiction: [
        "US_DOMESTIC",
        "EU_EEA",
        "UK",
        "APAC_NON_RESTRICTED",
        "OFFSHORE",
      ],
      execution_event_type: [
        "sync",
        "alert_triggered",
        "export",
        "rebalance_recommendation",
      ],
      market_category: [
        "Politics",
        "Macro / Economics",
        "Tech / AI",
        "Pop Culture",
      ],
      org_role: ["owner", "admin", "trader", "view_only"],
      plan_tier: ["pro", "syndicate", "enterprise"],
      rfq_side: ["YES", "NO"],
      rfq_status: ["open", "matched", "settled", "expired"],
      settlement_rail: ["Polygon_pUSD", "Kalshi_DCO", "Atomic_Escrow"],
      venue: ["Polymarket", "Kalshi"],
      webhook_trigger: [
        "arb_found",
        "delta_breach",
        "stop_loss_hit",
        "settlement_imminent",
      ],
    },
  },
} as const

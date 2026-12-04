# Roadmap — Phase 5
- [x] Stage 1: Team workspaces, roles (owner/admin/trader/view-only), invites, venue permissions, shared account pool, append-only audit log (/settings/organization)
- [x] Stage 2: Copy-trading vaults, proportional sizing, batch payloads, pause-only kill switch (/vaults)
- [x] Stage 3: Institutional risk — VaR, Sharpe/Sortino, expected shortfall, fee-adjusted resolution stress, concentration, correlation history, atomic dual-admin overrides (/analytics/institutional). Math and signed-in proposal/cancellation verified; second-admin approval awaits a second admin account, populated analytics await synced positions/history.
- [x] Stage 4: Nightly reconciliation (03:00 UTC) vs Polymarket data API + Kalshi ledger, discrepancy log (/reconciliation), in-app venue rate limiter

## Phase 6
- [x] Stage 1: Read-only fee-aware smart routing, saved simulated blueprints, command palette and detachable routing desk.
- [ ] Stage 2: Market microstructure tape, durable tick capture and deterministic replay.
- [ ] Stage 3: Worker-based Monte Carlo simulations; benchmark before claiming latency targets.
- [ ] Stage 4: Genuine zero-knowledge performance proofs (requires a proof circuit and proving infrastructure).
- [ ] Stage 5: Polygon pending-transaction ingestion and dedicated Kalshi streaming (requires supported external feed infrastructure), circuit breakers and telemetry.

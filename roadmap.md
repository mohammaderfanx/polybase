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

## Phase 7
- [x] Stage 1: Synthetic Basket Studio — visual multi-event legs, exact resolution enumeration, Gaussian-copula scenarios, fee-adjusted CPU/SVG payoff surface, theoretical hedge offsets, saved private/public templates, and simulated leg-risk blueprints (/studio). Signed-in save/reload, private anonymous access and 1.5% export cutoff checked; mobile has no horizontal overflow.
- [ ] Stage 2: Paper-only autonomous agent fleet, inventory skew, VPIN proxies and circuit breakers; no live execution.
- [ ] Stage 3: Oracle rulebook comparison with sourced text and reviewed divergence flags.
- [ ] Stage 4: Read-only cross-margin estimates and treasury alerts; no automatic bridging.
- [ ] Stage 5: Benchmarked WebGPU and binary transport; no latency claims without measurements or external relays.

## Phase 8
- [ ] Institutional foundation: private indicative OTC RFQs, three-venue eligibility profiles, tamper-evident RFQ ledger and exports.
- [ ] Treasury: fee-adjusted hold/exit yields, liquidity buffers, pre-funding and macro-overlay scenario tools.
- [ ] Developer ecosystem: scoped revocable keys, versioned read-only GraphQL API, playground and downloadable TypeScript/Python clients.
- [ ] External KYC provider connection and verified fee schedules: waiting on provider choice, credentials and compliance-approved jurisdiction/category rules. Unverified organizations remain fenced.
- [ ] Live bilateral matching/clearing, bridge/sweep integrations, gRPC/WebSocket infrastructure and community plugin publishing: require external providers and independently reviewed operating/compliance arrangements; no order execution or custody inside PolyBase.

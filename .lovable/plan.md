# Phase 7 — Apex Architecture

## Stage 1: Synthetic Strategy & Basket Studio
- Add `/studio`: a visual multi-event basket editor with YES/NO legs, venue selection, weights, AND/OR payoff logic, and conditional scenario controls.
- Build a deterministic payoff engine that enumerates binary resolutions, applies entry costs, venue fees, gas, and user-defined probability/correlation assumptions, and reports expected value, tail loss, joint outcomes, and estimated margin offsets.
- Generate simulated, ordered multi-leg blueprints only. Include a leg-risk warning at 1.5% adverse slippage; never send orders or claim atomic cross-venue execution.
- Add a responsive payoff surface with a CPU/SVG fallback; do not claim WebGPU acceleration unless a real GPU path and benchmark exist.
- Save private strategies and optional public templates with owner-scoped access and validated constituents.
- Add focused math and access-rule tests, route metadata, navigation, and command-palette access.

## Later stages
1. Paper-only autonomous agent fleet: bounded Avellaneda–Stoikov quotes, inventory skew, VPIN proxies, and local circuit breakers. No live execution daemons.
2. Oracle intelligence: manually sourced resolution-rule comparisons and divergence flags; no AI classification without a configured source and review path.
3. Capital-efficiency monitor: read-only margin pool estimates and treasury alerts; no automatic bridging.
4. Compute and transport: benchmark WebGPU and binary encoding before making latency claims.

## Technical notes
- Use the existing TanStack Start route, React Query, design-token, and Lovable Cloud patterns.
- New public tables receive explicit grants, RLS, owner/member policies, and useful indexes in the same migration.
- Keep all payoff and margin math pure and shared by UI and tests.
- Hardware passkeys, external regional relays, news firehoses, and real venue execution require separate infrastructure and are not represented as working features.

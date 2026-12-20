---
name: arownd-performance-engineering
description: Diagnose and improve Arownd's React Native runtime, network/data access, Supabase/Postgres query plans, media loading, and release footprint.
---

# Arownd Performance Engineering

## Measurement-first policy
Establish a baseline before optimization. Record device/OS, build type, app version, network conditions, dataset size, reproduction steps, metric, and measurement method. Do not invent performance numbers.

## Mobile review
- Profile cold/warm startup, navigation transitions, JS/UI thread responsiveness, memory, image decode/cache, list virtualization, and unnecessary renders.
- Inspect TanStack Query cache keys, stale times, duplicate requests, pagination, prefetching, and invalidation behavior.
- Review large screens and components for expensive derived work, unstable props, unbounded lists, and repeated network calls.
- Verify behavior on a representative lower/mid-range Android device and Arabic RTL layouts.
- Avoid adding dependencies or changing architectural patterns without a measured benefit.

## Backend review
- Inspect SQL query plans, indexes, row counts, pagination, N+1 patterns, payload size, RLS policy cost, and repeated auth helper evaluation.
- Review Supabase Realtime subscriptions for filters, lifecycle cleanup, duplicate listeners, and event fan-out.
- Review Edge Function latency, cold starts, external service timeouts, retry behavior, and payload limits.
- Treat query-plan changes and index additions as migrations requiring write/lock impact review.

## Arownd focus
Prioritize catalog/explore, product/store detail, cart/checkout, merchant dashboards, order tracking, notifications, image-heavy surfaces, and map/location flows.

## Output
Report baseline, bottleneck evidence, likely root cause, proposed change, trade-offs, regression risks, and before/after measurements. If no measurement is available, label the result as a hypothesis rather than a verified optimization.

## Guardrails
Do not run load tests against production without explicit approval. Do not create indexes or change cache policies blindly. Preserve correctness, inventory consistency, privacy boundaries, and notification semantics.

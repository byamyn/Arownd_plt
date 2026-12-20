---
name: arownd-supabase-engineering
description: Inspect and safely evolve Arownd's Supabase Postgres schema, RLS, Auth, Storage, Realtime, RPCs, and Edge Functions.
---

# Arownd Supabase Engineering

## Arownd backend boundary
Repository source of truth is under `supabase/`: `config.toml`, ordered SQL migrations, and Edge Functions. The linked project observed during the initial audit is `nagzoafkitfsqlcwsdau` (eu-west-1). Confirm the active project before every operation. Never assume a local migration file is applied to the live project.

## Mandatory sequence
1. Read the installed Supabase skill and current official docs/changelog for the feature being changed.
2. Inspect relevant migration files and current live objects. Compare migration history with repository migration filenames.
3. Map callers in `mobile/lib/` and API server to the RPC/table/function before changing a backend contract.
4. Review RLS, grants, ownership predicates, constraints, indexes, triggers, function search_path, SECURITY INVOKER/DEFINER, and Storage policies together.
5. Prefer least privilege and SECURITY INVOKER. When SECURITY DEFINER is truly necessary, document why, use a safe fixed search_path, validate caller identity/ownership, and restrict EXECUTE grants.
6. For exposed schemas, ensure RLS is enabled and policies match the intended access model. Authentication alone is not row-level authorization.
7. Keep multi-step commerce mutations atomic and idempotent; inspect inventory, order, merchant suborder, delivery and notification side effects.
8. Use read-only queries for discovery. Use migration workflow for durable schema changes and review generated SQL before applying.
9. After a change, run focused SQL verification and Supabase security/performance/health issues checks. Then test the calling app flow.
10. Update types and docs when schema contracts change.

## Arownd-specific cautions
- Checkout/order RPCs, inventory, merchant suborders, COD collection and shipment status transitions are high-impact.
- Notifications may be created by database triggers and then dispatched to push; avoid duplicate events and ensure recipient identity is correct.
- Account-country and browsing-country isolation must be preserved.
- Support conversations, disputes, reviews, store verification and account deletion contain user-sensitive data.
- Never assume a table or RPC's security is safe from its name alone; inspect its actual definition and grants.
- Never expose service-role or secret keys to mobile clients.

## Required report
For every backend change, state: migration name, objects changed, policies/grants, compatibility impact, verification query, issue/advisor results, and rollback strategy.

## Guardrails
- Never reset, pause, branch, restore, migrate, or mutate production without explicit approval.
- Never run destructive SQL or bulk updates without explaining scope and obtaining approval.
- Never use production data as test fixtures; redact personal data from logs and reports.

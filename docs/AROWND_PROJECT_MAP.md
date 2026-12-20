# Arownd Project Map

> Evidence-backed starting map. Last inspected: 2026-12-20. Repository: `byamyn/Arownd_plt`. Inspected branch: `main`. Commit: `b0b25b7ce26cd2f12d300f358aea4d4680ce6ed5`.
>
> This is an initial inventory, not a complete code audit. Refresh it when source, schema, or deployment configuration changes.

## 1. Repository structure

| Path | Responsibility | Evidence |
|---|---|---|
| `mobile/` | Expo Router / React Native mobile app | `mobile/package.json`, `mobile/app/`, `mobile/lib/` |
| `supabase/` | Supabase config, SQL migrations, Edge Functions | `supabase/config.toml`, `supabase/migrations/`, `supabase/functions/` |
| `artifacts/api-server/` | Separate TypeScript API server | `artifacts/api-server/package.json`, `src/` |
| `website/` | Web/legal and marketing site | `website/` |
| `lib/api-spec/` | API specification/codegen area | `lib/api-spec/` |
| `.github/workflows/` | CI, EAS build and update workflows | workflow YAML files |
| `.github/skills/` | Project-specific agent skill instructions | skill directories |

## 2. Verified package baseline

- Workspace uses pnpm 10.34.9 and Node 22.x (`package.json`).
- Mobile package is `@arownd/mobile`; scripts include `typecheck`, `test` (Vitest), `doctor`, `lint`, and `audit`.
- Inspected mobile dependencies include Expo ~58.1.4, Expo Router ~58.1.1, React 19.3.0, React Native ^0.88.2, Supabase JS ^2.118.0, and TanStack Query ^5.104.1.
- Re-read manifests before each change; versions may have moved since this snapshot.

## 3. Mobile route/service areas

Top-level routes observed under `mobile/app/` include authentication, home/explore, stores, product details, cart/checkout, orders, merchant, notifications, profile/settings, support, disputes, invitations, and legal/privacy screens.

Core service/state modules observed under `mobile/lib/` include auth/session, catalog, cart, checkout, customer orders, merchant products/orders/analytics/team, notifications/push, reviews, support, account deletion, country/region and address handling, maps/routing, and theme/i18n. Trace current callers before treating any route or service as fully operational.

## 4. Backend and integrations

- Supabase config sets project ref `nagzoafkitfsqlcwsdau`.
- Configured Edge Function entries include `send-push-notification` with `verify_jwt = false` and `arownd-aide` with `verify_jwt = true`. The push function must perform its own webhook authentication; verify its current implementation before changes.
- Other function directories observed: `external-products`.
- A separate API server exists under `artifacts/api-server/`.
- EAS profiles and build automation are in `mobile/eas.json` and `.github/workflows/eas-build.yml`.

## 5. Live Supabase scan signals (2026-12-20)

A live read-only schema/issue scan was performed against the linked project. The issue scan returned warning-level findings:
- 3 anon-executable SECURITY DEFINER functions.
- 44 authenticated-executable SECURITY DEFINER functions.
- Leaked-password protection disabled.
- 5 RLS init-plan performance findings on team task tables.

These are triage findings, not automatically vulnerabilities. Review function bodies, grants, caller checks, and intended exposure before proposing any remediation. Do not perform blanket revocations.

The live table inventory, full function definitions, storage policies, trigger definitions, and migration parity have not yet been completely documented here. Do not infer their completeness from this map.

## 6. Confidence labels

Use only:
- **Verified in code** — traced to current source at a named commit.
- **Verified live** — observed through the connected service.
- **Tested** — an actual test/device/build run passed.
- **Partial** — some layers traced, end-to-end path incomplete.
- **Not found** — searched relevant source and no implementation found.
- **Unknown** — not inspected or evidence unavailable.

## 7. Required next audit

1. Build route → component → service → RPC/table traceability for the main customer and merchant journeys.
2. Export and document live table columns, PK/FK relationships, RLS policies, grants, triggers, functions and storage buckets.
3. Compare repository migration files to live migration history and resolve any divergence in documentation.
4. Inspect all Edge Function source and API server auth/rate-limit boundaries.
5. Verify EAS profile/environment mappings and the latest CI/build runs.
6. Expand automated coverage around checkout, merchant fulfillment, notifications, account isolation, support and disputes.

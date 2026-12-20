---
name: arownd-expo-engineering
description: Develop, debug, and release the Arownd Expo Router and React Native application using the repository's exact SDK and native configuration.
---

# Arownd Expo Engineering

## Stack baseline
Arownd mobile lives in `mobile/`. Re-read `mobile/package.json`, `mobile/app.json`, `mobile/app.config.ts`, `mobile/eas.json`, and lockfiles every task. The last inspected baseline was Expo ~58.1.4, React 19.3.0, React Native ^0.88.2, Expo Router ~58.1.1, TypeScript ~5.8.3 and Vitest ^4.1.12. Do not use documentation for a different SDK major without checking compatibility.

## Workflow
1. Read the route, layout, related components, `mobile/lib` service/state modules, tests, and relevant native config before editing.
2. Follow existing Expo Router conventions and the current app architecture; avoid introducing a second navigation or data-fetching pattern.
3. Preserve localization and RTL behavior. Check Arabic and English strings, layout direction, mirrored icons, text wrapping, and keyboard behavior.
4. Keep business logic in existing/testable library modules where appropriate; keep screens focused on presentation and orchestration.
5. Respect TanStack Query cache/query-key conventions and existing Supabase service boundaries.
6. For native modules or config plugins, inspect generated Android/iOS config and existing plugins before editing. Never patch generated native output as the durable source when a config plugin is responsible.
7. Check Expo SDK compatibility for every native dependency. Do not upgrade Expo, React Native, or related packages as incidental cleanup.
8. Preserve EAS profiles and environment separation. Preview/internal APK is not a production AAB.
9. Add/update focused Vitest tests for pure state, validation, and service logic; use device E2E for critical flows when available.
10. Run applicable checks from `mobile/package.json`: typecheck, test, lint, doctor. Report commands actually run and their outcomes.

## Arownd-specific areas to treat carefully
- Auth/session: `mobile/lib/auth-service.ts`, `secure-session-storage.ts`, root layout and auth routes.
- Push: `mobile/lib/push-notifications.ts`, notification routes, Android icon config plugin, Firebase configuration.
- Commerce: cart, checkout, orders, merchant order and fulfillment services.
- Media: product/store/profile image helpers and storage policies.
- Maps/location: MapLibre and location/routing helpers.
- Localization/theme: `i18n.ts`, locale data, theme and design-system modules.

Always verify exact paths before relying on this list.

## Guardrails
- No secrets in client bundles or `EXPO_PUBLIC_*` variables except intentionally public values.
- Never put Supabase service-role/secret keys or Firebase service-account private keys in the app.
- No production deploy, OTA update, signing change, package upgrade, or destructive native cleanup without explicit user approval.
- Do not state a feature works based on a screen existing; trace and test the full flow.
- Consult current Expo documentation and changelog for SDK-sensitive changes.

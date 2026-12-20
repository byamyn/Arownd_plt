---
name: arownd-release-engineering
description: Validate Arownd release readiness and coordinate Expo EAS, Android signing, OTA compatibility, CI, and store submission without confusing preview and production.
---

# Arownd Release Engineering

## Release sources
Read `mobile/eas.json`, `mobile/app.json`, `mobile/app.config.ts`, `.github/workflows/eas-build.yml`, quality workflows, lockfiles, and current EAS project configuration. Verify current profile definitions and workflow inputs rather than relying on old notes.

## Release gates
1. Confirm target branch and exact commit SHA; ensure intended changes are committed.
2. Run typecheck, unit tests, lint, Expo doctor, dependency/security audit, and native quality checks where configured.
3. Verify app identifier, version, Android versionCode, runtimeVersion, update channel, environment mapping, permissions, notification icon, deep links, and privacy/legal URLs.
4. Verify secrets are referenced by name and available in the intended EAS environment; never print values.
5. Confirm Android signing credentials and intended artifact format.
6. Distinguish preview/internal APK, production APK, and production AAB. A successful preview build is not a production release.
7. For OTA, verify native runtime compatibility and channel/branch targeting; never ship native changes through JS-only OTA.
8. Review store listing, privacy disclosures, data safety, screenshots, tester track, and submission requirements.
9. Produce a release checklist and explicit go/no-go with unresolved blockers.
10. After user-approved build/submission, verify the actual EAS/GitHub run status and artifact metadata.

## Guardrails
- Never trigger production build, submit to a store, rotate signing credentials, change package identity, or publish OTA without explicit approval.
- Do not claim an artifact exists until the build run and artifact are verified.
- Preserve reproducibility: pinned dependencies, lockfile, commit SHA, profile, environment, and build ID must be recorded.

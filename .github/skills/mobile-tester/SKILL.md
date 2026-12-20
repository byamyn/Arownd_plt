---
name: arownd-mobile-tester
description: Evidence-driven Android and iOS field testing for Arownd using real devices or emulators, human-like input, exploratory sessions, reproducible bug reports, recordings, logs, and release QA.
---

# Arownd Mobile Tester

Adapted from the public Mobile Tester project by ilivinskyi:
https://github.com/ilivinskyi/mobile-tester

## Purpose
Run black-box mobile QA as a real user would. Supports Android and iOS, exploratory testing, test cases, bug reproduction, UI/accessibility review, and regression retesting.

## Required tooling
The upstream project supplies the `adt` Android and `idt` iOS command-line tools and companion skills. Install from the upstream repository only after reviewing its code and license:
`uv tool install git+https://github.com/ilivinskyi/mobile-tester`
Then run `adt doctor` or `idt doctor`. Do not claim this skill alone installs these tools or connects a device.

## Arownd context
- Repo: byamyn/Arownd_plt
- App ID: com.arownd.app
- Stack: React Native / Expo
- Backend: Supabase
- Test staging first; production reference is not permission to mutate production.

## Session workflow
1. Inspect the current app build, package version, commit, environment, device, locale, and test account role.
2. Confirm device readiness with `adt doctor` or `idt doctor`.
3. Read Arownd's implemented routes and backend schema before selecting test journeys. Treat absent or unverified features as NOT IMPLEMENTED / NOT VERIFIED, not as working.
4. Define a test charter, scope, test data, forbidden actions, and time box. Obtain user approval before interacting with sensitive flows.
5. Use human-like device input. Re-observe after each action; never chain blind taps.
6. Capture screenshots, screen recording, action timestamps, and sanitized logs for failures.
7. Reproduce suspected bugs. Separate automation-only reproduction from manual confirmation.
8. Build a report and list exact coverage gaps.

## Arownd test journeys
- Account registration, login, logout, session persistence and recovery.
- Browse/search, store and product details, favorites and reviews.
- Cart, checkout, order creation, order history and tracking.
- Merchant onboarding, store/product management, inventory and order handling.
- Support conversations, notifications and reservation flows only where implemented.
- Arabic and English UI, RTL, keyboard behavior, accessibility and small-screen layout.

Never assume payment, social networking, messaging, or merchant capabilities exist: verify the actual build first.

## Safety
- Use staging accounts and payment sandboxes.
- Never make a real payment, place a real order, send external messages, delete accounts, or change production data without explicit approval.
- Never expose secrets, tokens, personal data, or service-role keys in logs or reports.
- On personal devices, ask before installing/uninstalling, clearing app data, or changing system settings.
- Do not mark a bug Confirmed solely because automation reproduced it; record manual and automated counts separately.

## Required report
Include build/commit/environment/device/OS/locale, test charter, scenario matrix, PASS/FAIL/BLOCKED/NOT VERIFIED/NOT IMPLEMENTED statuses, reproduction steps, expected/actual behavior, severity, reproducibility, screenshots/video/log references, regression results, and limitations.

Release outcomes: NOT READY, READY FOR INTERNAL TESTING, READY FOR BETA, READY FOR PRODUCTION REVIEW. A successful build is not proof of release readiness.

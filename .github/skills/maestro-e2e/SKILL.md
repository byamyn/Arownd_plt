---
name: arownd-maestro-e2e
description: Design, implement, and run deterministic end-to-end UI tests for the Arownd React Native/Expo app using Maestro on Android and iOS simulators.
---

# Arownd Maestro E2E

Tool source and documentation: https://github.com/mobile-dev-inc/maestro
Documentation: https://maestro.mobile.dev/

## Purpose
Use Maestro for repeatable black-box UI journeys and regression coverage. Maestro is complementary to exploratory field testing; it does not replace real-device manual checks.

## Setup checks
1. Inspect the installed Maestro version and current project configuration.
2. Verify the target emulator/simulator is booted and the intended Arownd build is installed.
3. Confirm app ID `com.arownd.app` against the current Expo/native configuration.
4. Use dedicated staging accounts and test data.
5. Store flows in the repository's existing Maestro test convention; do not invent a second convention if one already exists.

## Flow design
- Keep each flow focused on one user journey.
- Prefer stable accessibility labels and test IDs over fragile coordinates.
- Assert visible state after navigation and important actions.
- Wait for observable UI state rather than fixed sleeps.
- Include positive, validation, empty, network-error, retry, and cancellation paths.
- Keep test data deterministic and make cleanup scoped to records created by the test.
- Use environment-specific configuration without committing credentials.

## Arownd coverage
Create flows only for features verified in the current app:
- Authentication.
- Search and product/store discovery.
- Product detail, favorites and reviews.
- Cart and checkout using payment sandbox only.
- Customer order lifecycle.
- Merchant product and order management.
- Notifications and support where implemented.
- Arabic RTL layout and key screens.

## Arabic and RTL
Run flows with Arabic locale/direction and English. Assert that critical controls remain visible, labels are readable, navigation works, keyboard does not obscure fields, and mixed Arabic/Latin strings render correctly. Use screenshots for visual review; text assertions alone do not prove layout quality.

## Execution and reporting
For every run record Maestro version, OS, device, app build, commit, environment, locale, flow name, result, logs and screenshots. On failure, capture the failed command, screen state and reproduction steps. Rerun a failure before classifying it as deterministic.

## Safety
Never run live payment, real customer orders, account deletion, external messaging, or destructive production actions. Require explicit approval for sensitive actions. Do not put credentials in YAML, shell history, screenshots, or committed files.

## Important limitation
This skill describes how to use Maestro; it does not install Maestro or execute flows by itself. The CLI, Android SDK / Xcode simulator, app build, and an execution environment are required.

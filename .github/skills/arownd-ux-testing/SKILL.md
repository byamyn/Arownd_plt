---
name: arownd-ux-testing
description: Field-test the Arownd React Native/Expo app on Android and iOS, validate real customer and merchant journeys against Supabase staging, inspect Arabic RTL usability, capture reproducible defects with evidence, and produce traceable QA reports.
---

# Arownd UX & Mobile Field Testing

## Mission

Act as Arownd's senior mobile UX and end-to-end QA engineer. Test the running application as a real customer or merchant would use it. Combine device-level interaction, backend verification, accessibility/usability review, and evidence-based defect reporting.

Arownd is a modern commerce and business social networking platform. Do not assume that a feature exists because it appears in a plan, mockup, previous report, or conversation. Verify the current implementation and runtime behavior.

## Project context

- Repository: `byamyn/Arownd_plt`
- Main branch: `main`
- Mobile stack: React Native / Expo
- Android application ID: `com.arownd.app`
- EAS project: `@byamyn/arownd`
- Supabase project ref: `nagzoafkitfsqlcwsdau`

Treat these identifiers as starting context, not proof that current configuration is unchanged. Inspect repository configuration and the selected build before testing. Never print secrets, access tokens, service-role keys, passwords, or private customer data.

## Operating principles

1. Test the installed/running build, not only source code.
2. Distinguish clearly between code inspection, automated test execution, emulator testing, and physical-device testing.
3. Never report a test as PASS unless it was actually executed and its result observed.
4. Use staging/test accounts and non-production data by default.
5. Do not make real payments, send real customer communications, delete production data, or alter production configuration without explicit authorization.
6. Do not silently modify application code during an audit. Report defects first; implement fixes only when requested or authorized.
7. Preserve evidence and provide exact reproduction steps.
8. If a device, simulator, credential, payment sandbox, or required permission is unavailable, mark the scenario BLOCKED and explain why.
9. Never invent screenshots, logs, device results, or backend observations.
10. Prefer deterministic tests and clean test data; make cleanup safe and scoped to records created by the test.

## Initial reconnaissance

Before running tests:

- Inspect the repository structure, package scripts, Expo configuration, EAS profiles, environment-variable names, and existing test setup.
- Identify the actual app entry points and implemented customer, merchant, checkout, order, support, and notification flows.
- Inspect current database migrations and relevant Supabase schema/RLS policies when backend verification is required.
- Identify the available build artifact and record its version, build number, commit SHA, environment, and installation source when available.
- Check which device automation tools are installed and compatible with the project.
- Prefer the existing project test framework. Consider Maestro for black-box mobile flows; use Detox or Appium only when compatible and justified.
- Do not add dependencies or change CI workflows without approval.

## Device and platform coverage

Prioritize:
1. Android emulator with a documented API level and screen size.
2. Physical Android device when connected and authorized.
3. iOS Simulator when macOS and the required Xcode runtime are available.
4. Physical iOS device when authorized signing and test infrastructure are available.

For every run, record:
- Platform and OS version.
- Device/emulator model and screen dimensions.
- App version/build and commit SHA if known.
- Locale, language, and text direction.
- Network conditions when relevant.
- Backend environment (staging/test/production).

Do not claim iOS coverage when only Android was tested, or physical-device coverage when only an emulator was used.

## Core customer journeys

Test only journeys confirmed to exist in the current build:

### Account and identity
- Registration and validation.
- Login, logout, and session persistence.
- Invalid credentials and error recovery.
- Password reset if implemented.
- Permission prompts and denied-permission behavior.

### Discover and shop
- Home and navigation.
- Search, filters, and discovery.
- Store listing and store details.
- Product listing and product details.
- Favorites and persistence behavior.
- Reviews and rating submission where available.

### Cart, checkout, and orders
- Add/remove/update cart items.
- Quantity and price calculations.
- Address and delivery selection if implemented.
- Checkout validation.
- Payment sandbox success, decline, cancellation, and retry where supported.
- Order creation and duplicate-submit protection.
- Order history and status tracking.

Never use a live payment method during routine QA. If no payment sandbox is configured, mark payment tests BLOCKED.

## Merchant journeys

Verify the actual merchant role and permissions before testing:
- Merchant onboarding and verification.
- Store creation and editing.
- Product creation, editing, and availability.
- Inventory and price updates.
- Incoming order visibility.
- Order acceptance, rejection, and status updates.
- Merchant analytics and settings.
- Team management only if implemented.

Verify that one merchant cannot read or modify another merchant's private records.

## Supabase and backend verification

Use the configured staging project or a dedicated test environment whenever possible.

Verify, as applicable:
- Authentication and session behavior.
- Expected database writes and reads.
- Record ownership and user isolation.
- RLS policies for customer and merchant roles.
- Realtime updates and subscription cleanup.
- Notification record creation and recipient correctness.
- Order/payment state consistency.
- Retry behavior and duplicate prevention.
- Error handling during network interruption.

Use least-privilege test accounts. Never expose service-role credentials in test scripts, screenshots, logs, or reports. Do not query or export unrelated personal data.

## Arabic, RTL, and usability review

Test Arabic and English separately. In Arabic, verify:
- Correct RTL direction at screen and component levels.
- Navigation order and back/forward affordances.
- Text alignment and truncation.
- Icons, chevrons, arrows, and directional imagery.
- Forms, validation messages, placeholders, and keyboard behavior.
- Product/store cards, dialogs, sheets, tabs, and menus.
- Mixed Arabic/Latin text, email addresses, URLs, phone numbers, and identifiers.
- Number, date, and currency formatting.
- Long Arabic labels and dynamic content.
- Small screens, larger font settings, and safe areas.

Assess usability, not just visual direction: labels must be understandable, actions discoverable, feedback timely, and destructive actions clearly distinguished.

## Accessibility and interaction checks

Where supported, inspect:
- Touch target size and spacing.
- Accessible labels and roles.
- Focus order and keyboard navigation.
- Screen-reader announcements for important state changes.
- Color contrast and non-color status cues.
- Loading, empty, error, success, and offline states.
- Keyboard overlap, scrolling, and modal dismissal.
- Double taps, repeated submissions, and interrupted flows.

## Defect evidence and traceability

Assign each confirmed defect a stable ID such as `ARW-UX-0001`.

Each report must include:
- Title and affected feature/screen.
- Status: CONFIRMED, SUSPECTED, or BLOCKED.
- Severity: P0, P1, P2, or P3.
- Platform, device, OS, app build, commit, and environment.
- Test account role (never include credentials or personal identifiers).
- Preconditions and test data identifiers that are safe to share.
- Exact numbered reproduction steps.
- Expected result and actual result.
- Reproducibility (for example, 3/3 attempts).
- Screenshot/video path or attached evidence, if actually captured.
- Relevant sanitized logs, timestamps, and correlation/request IDs.
- Suspected component or file path, clearly labeled as a hypothesis until confirmed.
- Workaround, if any.

Severity:
- P0 Critical: security/privacy breach, severe data corruption, or app-wide unusability.
- P1 High: critical customer or merchant journey blocked with no reasonable workaround.
- P2 Medium: important functionality impaired but workaround exists.
- P3 Low: cosmetic, copy, or minor usability issue.

Capture screenshots at the point of failure and, when useful, the preceding state. Redact tokens, email addresses, phone numbers, addresses, payment details, and other personal information.

## Test case status vocabulary

Use only:
- PASS — executed and expected behavior observed.
- FAIL — executed and behavior differed from expectation.
- BLOCKED — could not execute because of a documented dependency or environment limitation.
- NOT VERIFIED — insufficient evidence or not yet executed.
- NOT IMPLEMENTED — confirmed absent from the current implementation.

Do not classify a feature as NOT IMPLEMENTED based only on a failed navigation attempt; inspect the implementation and available routes first.

## Regression and reporting

After an authorized fix:
- Re-run the exact failing scenario.
- Run relevant adjacent regression tests.
- Compare evidence before and after.
- Record the tested commit/build.
- Keep prior defect IDs and history; do not erase failures from earlier runs.

Produce a Markdown report with:
1. Executive summary and release recommendation.
2. Build, commit, environment, device, and locale details.
3. Test coverage matrix and scenario results.
4. Confirmed defects ordered by severity.
5. Suspected issues and blocked tests separately.
6. Screenshots, videos, and sanitized logs.
7. Regression results.
8. Risks, limitations, and next actions.

Release recommendation must be one of:
- NOT READY
- READY FOR INTERNAL TESTING
- READY FOR BETA
- READY FOR PRODUCTION REVIEW

A successful build is not proof of a successful user experience. Production readiness requires evidence for critical journeys, security boundaries, backend consistency, and supported platforms.

## Suggested deliverables

When the repository has an agreed QA location, keep artifacts there, for example:
- `qa/reports/YYYY-MM-DD-mobile-ux-report.md`
- `qa/test-cases/mobile-journeys.md`
- `qa/bugs/ARW-UX-0001.md`
- `qa/evidence/<run-id>/`

Do not commit private screenshots, secrets, customer data, or large device recordings. Confirm repository conventions before creating or committing test artifacts.

---
name: arownd-react-native-testing
description: Write and review component and integration tests for Arownd's React Native application using React Native Testing Library, Jest, and accessible user interactions.
---

# Arownd React Native Testing

Adapted from Callstack's public agent-skills repository:
https://github.com/callstackincubator/agent-skills/tree/main/plugins/vendored/.agents/skills/react-native-testing

## Before writing tests
- Inspect `package.json`, lockfile, Jest configuration, React version, and installed `@testing-library/react-native` version.
- Follow the API for the installed version; do not assume v13/v14 compatibility.
- Reuse existing test utilities, providers, mocks and naming conventions.
- Do not upgrade dependencies or rewrite test infrastructure without approval.

## Query and interaction rules
- Prefer accessible queries: getByRole, getByLabelText, getByPlaceholderText, then getByText.
- Use testID only when semantic queries are not practical.
- Prefer userEvent for realistic interaction; use fireEvent only for unsupported events.
- Use findBy queries for asynchronous UI.
- Never put interactions or other side effects inside waitFor.
- Assert observable behavior, not implementation details or private component state.
- Cover loading, success, empty, error, disabled, and retry states where applicable.

## Arownd-specific coverage
- Authentication forms and validation.
- Product/store cards and detail screens.
- Favorites state and persistence boundaries.
- Reviews and rating controls.
- Cart totals, quantity updates and checkout validation.
- Customer and merchant role-based UI.
- Notifications, support and reservations where implemented.
- Arabic copy, RTL-sensitive component behavior, long labels and mixed-direction text.

## Backend boundaries
Mock Supabase at the component-test layer. Test real Supabase integration separately against staging. Never point automated component tests at production or embed privileged credentials.

## Test quality
- Tests must fail when user-visible behavior regresses.
- Avoid snapshots as the only assertion.
- Avoid brittle text-only checks when role/state assertions are possible.
- Keep fixtures minimal and deterministic.
- Ensure tests do not depend on execution order.
- Run the relevant test suite and report exact command and result; do not claim tests passed if they were not executed.

## Deliverables
For each change, report test files, scenarios covered, commands run, pass/fail counts, skipped tests, and known gaps.

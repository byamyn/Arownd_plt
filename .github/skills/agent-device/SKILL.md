---
name: arownd-agent-device
description: Safely inspect and interact with Android and Apple-platform devices for Arownd QA, capture screenshots, inspect UI hierarchy, and verify each action.
---

# Arownd Agent Device

Adapted from Callstack's public agent-skills repository:
https://github.com/callstackincubator/agent-skills/tree/main/plugins/vendored/.agents/skills/agent-device

## Purpose
Provide a disciplined device interaction loop for exploratory QA and acceptance testing. Use a supported device-control tool available in the execution environment; this skill does not itself provide device access.

## Mandatory interaction loop
1. Confirm the selected device/simulator and target app.
2. Inspect the current screen before acting.
3. Prefer accessibility refs, semantic selectors, or UI hierarchy over raw coordinates.
4. Perform one action at a time.
5. Re-inspect after every meaningful state change; discard stale element references.
6. Verify the expected result before continuing.
7. Capture evidence at the point of failure.
8. Close the app session cleanly when finished.

## Safety defaults
- Begin with read-only inspection.
- Use only the smallest reversible action needed.
- Ask before payments, orders, sending messages, deleting data/accounts, changing account settings, accepting legal terms, or changing system settings.
- Never use production data for exploratory mutation.
- Never reveal credentials or private user information in screenshots or logs.

## QA usage
For exploratory bug hunting, combine this device skill with `arownd-mobile-tester`.
For repeatable flows, use `arownd-maestro-e2e`.
For component tests, use `arownd-react-native-testing`.

## Evidence
Record device model, OS version, screen dimensions, app build, locale, action sequence, screenshot/video paths, and sanitized logs. Mark a result BLOCKED if no compatible device-control runtime or connected device is available.

## Verification discipline
Do not infer that a tap succeeded. Confirm visible state. Do not report a defect from a single ambiguous screenshot if a reproducible sequence can be collected. Separate observations, suspected defects, and confirmed defects.

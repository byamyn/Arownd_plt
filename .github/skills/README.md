# Arownd QA Skills

Four focused skill entry points for the Arownd mobile QA workflow.

| Folder | Responsibility | Upstream reference |
|---|---|---|
| `.github/skills/mobile-tester/` | Exploratory Android/iOS field testing, human-like actions, evidence and QA reports | https://github.com/ilivinskyi/mobile-tester |
| `.github/skills/maestro-e2e/` | Repeatable Maestro end-to-end UI flows | https://github.com/mobile-dev-inc/maestro |
| `.github/skills/react-native-testing/` | React Native component/integration tests with RNTL and Jest | https://github.com/callstackincubator/agent-skills/tree/main/plugins/vendored/.agents/skills/react-native-testing |
| `.github/skills/agent-device/` | Device inspection and safe UI interaction | https://github.com/callstackincubator/agent-skills/tree/main/plugins/vendored/.agents/skills/agent-device |

## Important
These are curated Arownd-specific skill adaptations, not complete vendored copies of the upstream repositories. No third-party executable code or CLI binaries were copied. Install and review upstream tools separately before running them.

The Mobile Tester CLI requires its upstream `adt` / `idt` tools. Maestro requires the Maestro CLI. React Native Testing Library requires compatible project dependencies. Agent-device requires a compatible device-control runtime.

All testing must use staging/test data by default. Live payments, real orders, external messages, destructive account actions, and production mutations require explicit approval. A skill file is not evidence that a device test has run.

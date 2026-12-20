# Arownd Engineering and QA Skills

Arownd's project-specific skill set is organized by engineering responsibility. These files are curated instructions for agents; they are not executable tools, do not install CLIs, and do not prove that a test or audit has run. Upstream provenance, reviewed MIT licenses, pinned source commits, and compatibility decisions are documented in [UPSTREAM_SOURCES.md](./UPSTREAM_SOURCES.md).

## Project understanding
| Folder | Responsibility |
|---|---|
| `.github/skills/arownd-project-intelligence/` | Evidence-backed repository, screen, service, database, integration and feature mapping |

## Engineering
| Folder | Responsibility | Reference |
|---|---|---|
| `.github/skills/expo-engineering/` | Expo SDK, Expo Router, React Native, native config and EAS-aware app development | https://github.com/expo/skills |
| `.github/skills/supabase-engineering/` | Postgres, RLS, Auth, Storage, Realtime, RPCs and Edge Functions | https://github.com/supabase/agent-skills |
| `.github/skills/security-engineering/` | Threat modeling, authorization, secret handling, API and database security | https://supabase.com/docs/guides/security |
| `.github/skills/performance-engineering/` | Mobile profiling, data fetching, SQL/query plans, Realtime and media performance | https://github.com/callstackincubator/agent-skills |
| `.github/skills/release-engineering/` | EAS, Android release gates, OTA compatibility and store readiness | https://docs.expo.dev/eas/ |

## Quality assurance
| Folder | Responsibility | Reference |
|---|---|---|
| `.github/skills/mobile-tester/` | Exploratory Android/iOS field testing, evidence and QA reports | https://github.com/ilivinskyi/mobile-tester |
| `.github/skills/maestro-e2e/` | Repeatable Maestro end-to-end UI flows | https://github.com/mobile-dev-inc/maestro |
| `.github/skills/react-native-testing/` | React Native component/integration tests | https://github.com/callstackincubator/agent-skills |
| `.github/skills/agent-device/` | Device inspection and safe UI interaction | https://github.com/callstackincubator/agent-skills |

## Usage and safety
- Read the relevant skill before working in that domain; read project-intelligence before broad changes.
- Always verify the current branch, commit, dependency versions, and live backend state.
- Read-only discovery first. Production schema/data changes, deployments, OTA updates, signing changes, store submissions, and destructive operations require explicit approval.
- Use staging/test accounts and data by default.
- Treat upstream links as references. These are Arownd-specific adaptations, not wholesale copies of third-party skill repositories.
- A skill file is guidance only: it does not install the upstream CLI or prove that a workflow has executed.

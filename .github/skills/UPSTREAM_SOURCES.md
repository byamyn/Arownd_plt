# Upstream skill sources and compatibility

The Arownd skills in this repository are **curated, project-specific adaptations**. They are not complete vendored copies of upstream skill packages. Their workflows are tailored to Arownd's checked Expo / React Native / Supabase stack, and they intentionally avoid prescribing dependency upgrades or commands that have not been validated in this repository.

All three upstream repositories below publish an MIT license. The upstream license files were checked on 2026-12-20. The commit identifiers pin the source snapshot reviewed for this adaptation; re-check upstream before refreshing these notes.

| Arownd skill | Upstream source | Reviewed source commit | Upstream license | Why selected |
|---|---|---|---|---|
| `.github/skills/expo-engineering/` | [expo/skills — expo-overview](https://github.com/expo/skills/tree/main/plugins/expo/skills/expo-overview), [expo-router](https://github.com/expo/skills/tree/main/plugins/expo/skills/expo-router), [expo-data-fetching](https://github.com/expo/skills/tree/main/plugins/expo/skills/expo-data-fetching) | `759923e0f388dbdab41d014a47fbf87a74bf6621` | MIT — [LICENSE](https://github.com/expo/skills/blob/main/LICENSE) | Expo SDK-aware routing, navigation, data fetching and EAS practices. |
| `.github/skills/supabase-engineering/` | [supabase/agent-skills — supabase](https://github.com/supabase/agent-skills/tree/main/skills/supabase), [supabase-postgres-best-practices](https://github.com/supabase/agent-skills/tree/main/skills/supabase-postgres-best-practices) | `c9be0e931b7930f7d02126d04774d904c381e7d7` | MIT — [LICENSE](https://github.com/supabase/agent-skills/blob/main/LICENSE) | Supabase product workflows, Postgres, RLS, authorization, migrations and query performance. |
| `.github/skills/performance-engineering/` | [callstackincubator/agent-skills — react-native-best-practices](https://github.com/callstackincubator/agent-skills/tree/main/skills/react-native-best-practices) | `59e9d17446a248b21d86f078fcd0bd2d36db1ca4` | MIT — [LICENSE](https://github.com/callstackincubator/agent-skills/blob/main/LICENSE) | Measurement-first React Native performance profiling and optimization. |
| `.github/skills/security-engineering/` | [Supabase security guidance](https://supabase.com/docs/guides/security) and the Supabase agent skills above | `c9be0e931b7930f7d02126d04774d904c381e7d7` | MIT for the referenced agent skills; documentation remains subject to its site terms | Authorization, RLS, SECURITY DEFINER, storage, webhook and supply-chain review. |

## Compatibility decisions

- The 79-skill `zakariaf/ReactNative-Skills` collection advertises an Expo SDK 57 / React Native 0.86 reference stack. Arownd's checked manifest is on a newer Expo / React Native baseline, so the collection was **not bulk-imported**. Individual skills require a compatibility review before adoption.
- Expo's current skill set contains instructions and APIs that vary by SDK. The Arownd adaptation requires agents to re-read the actual project manifests and use SDK-matched documentation before applying an example.
- Callstack's React Native performance guidance is used as a measurement methodology, not as permission to install `agent-device`, change libraries, or run profiling commands without checking local tooling.
- Supabase's Postgres guidance is mandatory context before SQL, schema, RLS, index, trigger or database-function changes. Production changes still require explicit user approval.
- These files are agent guidance only. They do not install CLIs, packages, plugins, or device runtimes.

## Refresh procedure

1. Check the upstream repository's current license and skill entry points.
2. Review changed instructions and version assumptions against Arownd's current lockfile and app configuration.
3. Update the pinned commit and this source table.
4. Adapt only the necessary guidance; do not copy large reference trees that are not used by Arownd.
5. Re-read every changed file from GitHub and run applicable repository checks.

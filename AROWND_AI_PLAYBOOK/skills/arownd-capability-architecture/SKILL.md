---
name: arownd-capability-architecture
description: Safely evolve Arownd from legacy personal and merchant account classification toward one person identity with multiple optional, server-authorized capabilities while preserving existing store ownership and commerce permissions.
---

# Arownd Capability Architecture

## Mission

Design and implement the one-account, multiple-capability model without creating separate sign-in identities or breaking existing merchant operations.

## Required context

Read:
- AROWND_AI_PLAYBOOK/CURRENT_STATE.md
- AROWND_AI_PLAYBOOK/PRODUCT_VISION.md
- AROWND_AI_PLAYBOOK/ARCHITECTURE_MAP.md
- AROWND_AI_PLAYBOOK/AI_AGENT_RULES.md
- .github/skills/arownd-project-intelligence/SKILL.md
- .github/skills/supabase-engineering/SKILL.md
- .github/skills/security-engineering/SKILL.md

## Existing compatibility constraints

- auth.users remains the person's sign-in identity.
- profiles.account_type currently has personal and merchant values.
- user_roles currently carries customer and merchant roles.
- stores.owner_id is authoritative for existing store ownership.
- store_team_members is a separate store collaborator membership model.
- Existing store RPCs and policies depend on merchant role/account classification.
- Public profile projection currently supports both personal and merchant profiles when visibility is enabled.

Recheck these facts in the target commit and live environment before relying on them.

## Design principles

1. Separate person identity, capabilities, managed presences, store ownership, and team membership.
2. A capability is not a new account and does not create another Auth user.
3. UI preference or local toggle never grants backend authorization.
4. Model eligibility, activation, suspension, verification, and revocation explicitly where the product requires them.
5. Preserve legacy account_type and user_roles during compatibility migration.
6. Do not merge store_team_members into social presence memberships without a role-by-role authorization mapping.
7. Prefer additive schema evolution and explicit compatibility adapters.
8. Avoid creating one presence per user/store automatically without an approved product rule.

## Investigation checklist

- Find every read/write of account_type and user_roles in mobile, API, migrations, functions, triggers, and policies.
- Inspect every store creation RPC, store INSERT policy, product/offer mutation, merchant order action, media path, analytics function, and team permission.
- Trace login, logout, account switching, query cache, local storage, and device tokens.
- Build a matrix for personal user, store owner, store admin, store staff, invited collaborator, suspended user, and unauthorized user.
- Identify which capabilities require identity verification, email confirmation, geographic eligibility, or human review.

## Implementation contract

- Store capability state in a server-authoritative model only after schema and lifecycle are approved.
- Keep the client as a presentation of server-provided capabilities.
- Validate every privileged operation in RPC/RLS/API using auth.uid() and trusted ownership/membership data.
- Ensure revocation takes effect immediately for privileged operations.
- Define behavior for existing accounts and incomplete merchant onboarding.
- Keep migrations reversible where practical and support older app versions during rollout.

## Tests required

- Personal account with no capabilities.
- Existing merchant account.
- Store owner and each store-team role.
- User with multiple capabilities.
- Capability pending, active, suspended, revoked.
- Client attempts to forge user ID, role, account type, or capability state.
- Account switch on one device does not leak cart, query data, or notification ownership.

## Deliverables

Provide:
- Current authorization dependency inventory.
- Target capability model and lifecycle.
- Compatibility matrix.
- Migration and rollout proposal (not applied without approval).
- RLS/RPC policy matrix.
- Focused unit, integration, and end-to-end tests.

Never remove legacy authorization fields until every consumer has been migrated and equivalence has been demonstrated.

---
name: arownd-social-commerce
description: Design and implement Arownd's social publishing, feed, relationships, moderation, and commerce-linked content while preserving the existing catalog, pricing, inventory, and checkout as the commerce source of truth.
---

# Arownd Social Commerce Engineering

## Mission

Build a useful social-business network where content helps people discover real stores and products and move into the existing purchase journey.

## Required context

Read:
- AROWND_AI_PLAYBOOK/PRODUCT_VISION.md
- AROWND_AI_PLAYBOOK/ARCHITECTURE_MAP.md
- AROWND_AI_PLAYBOOK/AI_AGENT_RULES.md
- docs/AROWND_SOCIAL_BACKEND_READINESS.md
- docs/AROWND_SOCIAL_BACKEND_IMPLEMENTATION_BLUEPRINT.md
- .github/skills/supabase-engineering/SKILL.md
- .github/skills/security-engineering/SKILL.md
- .github/skills/arownd-ux-testing/SKILL.md

Recheck current branch and schema; blueprint names are proposed until verified.

## Product boundaries

- Person profiles and stores remain distinct entities.
- A post may be authored by a person or an explicitly managed presence.
- Managed presence publishing requires active membership and an allowed role.
- Posts reference existing product/store/offer identifiers; they do not own prices, stock, checkout, or orders.
- Public, followers-only, and private visibility must be enforced by the backend.
- A public post does not make private media or profile fields public.

## Required feature domains

- Posts and media metadata.
- Feed pagination and ranking boundaries.
- Follows and managed-presence memberships.
- Reactions, comments, saves, and reposts.
- Blocks and mutes.
- Reports, moderation state, and append-only moderation events.
- Safe references to products, offers, and stores.
- Dedicated media storage with upload, read, deletion, and moderation lifecycle.

Do not build all domains in one large migration. Sequence a minimal vertical slice and expand based on product validation.

## Authorization rules

- Derive person authorship from auth.uid(); never accept author identity from client input.
- Presence authorship requires an active membership checked server-side.
- Do not trust client-supplied visibility, moderation status, verified badges, counters, or timestamps.
- Apply block rules consistently to discovery, feed, follows, comments, and reactions.
- UPDATE policies need safe USING and WITH CHECK predicates.
- Use safe projections for public profiles; never expose full profiles rows.
- Private/follower-only media must not use unrestricted public URLs.
- Moderation privileges must come from trusted server-side roles.

## Feed and performance

- Prefer cursor pagination over offset pagination for growing feeds.
- Define stable ordering and tie-breakers.
- Add indexes based on measured query patterns.
- Avoid N+1 queries for author, media, and commerce references.
- Do not calculate ranking from unbounded scans.
- Treat counters as derived/maintained data with abuse and consistency controls.
- Cache public content carefully; never let cache keys cross user visibility contexts.

## UX requirements

- Publishing should be short and understandable.
- Clearly show who is publishing: person or managed business/creator presence.
- Make audience selection visible before publishing.
- Provide accessible loading, empty, retry, and moderation states.
- Preserve Arabic RTL and English layout behavior.
- Link to the existing product/store detail and checkout paths.

## Tests required

- Author, follower, non-follower, anonymous, blocked, muted, store member, and moderator visibility matrix.
- Forged author and presence IDs.
- Private media access attempts.
- Post deletion and media cleanup.
- Comments/reactions after block or moderation.
- Feed pagination with concurrent inserts.
- Commerce references to deleted/unavailable products and stores.
- No changes to product price, stock, or checkout authority through social endpoints.

## Deliverables

Provide a small-scope product slice, schema/API contract, RLS/storage matrix, UI states, test plan, performance assumptions, moderation lifecycle, and rollout/rollback plan.

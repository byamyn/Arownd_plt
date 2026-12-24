# Arownd — Social Backend Implementation Blueprint

**Status:** Reviewable implementation specification; not an applied migration.
**Target branch:** `feature/global-platform-foundation`
**Safety boundary:** This document changes repository documentation only. It does not execute SQL, alter Supabase, create Storage buckets, or deploy anything.

## 1. Architectural decisions

1. `auth.users` remains the only person sign-in identity. Do not create buyer, merchant, creator, or brand login tables.
2. `public.profiles` remains the person profile. A person's profile identity and public visibility must not be changed merely because they own or join a store.
3. Stores remain the commerce source of truth. Posts reference existing store/product/offer IDs; they never copy inventory, price, checkout, or order authority.
4. Publishing identity is explicit. A person can publish as themselves or as a managed presence only when an active membership grants the required capability.
5. Editorial brand-directory entries and verified official brand presences are separate records and separate trust states.
6. Every exposed table gets RLS. Client-supplied user IDs, account type, user metadata, or UI role selections are never authorization evidence.

## 2. Proposed relational model

Names below are proposed and must be checked against the live schema and migration history before implementation.

### Managed identities

- `managed_presences`: `id`, `kind` (creator/business/organization/official_brand), `handle`, `display_name`, `status`, `created_at`. Unique normalized handle; status is controlled server-side.
- `presence_memberships`: `presence_id`, `user_id`, `role` (owner/admin/editor/analyst), `status`, `created_at`, `revoked_at`. Unique active membership per user/presence; owner transfer and last-owner protection are transactional.
- Existing `stores` are not duplicated. Add a dedicated, reviewed association from a managed presence to a store only if needed, with a real FK and explicit authorization.

A presence is not an Auth user. A membership grants narrowly scoped capabilities, not a second account. A store owner/team membership remains authoritative for existing commerce operations until a reviewed migration explicitly reconciles it.

### Publishing

- `social_posts`: `id`, `author_user_id` (nullable only when a managed presence is the author), `author_presence_id` (nullable), `body`, `visibility` (public/followers/private), `status` (draft/published/under_review/removed/archived), `published_at`, `created_at`, `updated_at`.
- Exactly one author identity is required: user OR presence, never both or neither. Enforce with a CHECK constraint.
- User authorship is always derived from `auth.uid()` on insert. Presence authorship requires an active membership with a publishing role. The client cannot set moderation state or publication timestamps.
- `social_post_media`: `id`, `post_id`, `storage_path`, `media_type`, `mime_type`, `byte_size`, `width`, `height`, `duration_ms`, `sort_order`, `created_at`. Storage path is unique; MIME, size, dimensions, and duration are validated server-side.
- `social_post_entity_refs`: `post_id`, `entity_type`, `entity_id`, `sort_order`. Prefer typed FK tables or separate nullable FK columns if polymorphic references cannot guarantee referential integrity. Only existing commerce entities are referenced.

### Community graph

- `social_follows`: follower user, followed user OR presence, state, timestamps. Unique relationship; prohibit self-follow and enforce block checks in both directions.
- `social_reactions`: post, user, reaction type, created_at. Unique per user/post/type (or one reaction per user/post if product policy chooses that model).
- `social_comments`: post, author user, optional parent comment, body, status, timestamps. Parent must belong to the same post; enforce bounded reply depth or a documented threading model.
- `social_saves`: user, post, created_at; unique user/post.
- `social_reposts`: user, post, optional commentary, created_at; unique user/post.
- `social_blocks` and `social_mutes`: actor user, target user OR presence, created_at. Blocks override follows and all discovery/interaction visibility. Mutes suppress feed delivery but do not grant access.
- `social_reports`: reporter, target type/id, reason, details, status, created_at. Reporter may read their own reports only; moderation queue is privileged.
- `social_moderation_events`: target, actor/moderator, action, reason, evidence reference, created_at. Append-only audit record; client writes prohibited.

### Brand directory and verification

- `brand_directory_entries`: editorially maintained factual entry, source references, review state, and disclosure that it is informational and not an official account.
- `brand_claim_requests`: claimant user, directory entry, evidence references, status, reviewer, timestamps.
- A verified official brand presence is created or enabled only after a reviewed claim. A directory entry alone never grants posting rights or an official badge.

## 3. RLS and authorization contract

### General rules

- Use `TO authenticated` plus explicit ownership/membership predicates; authentication alone is not authorization.
- Use `(select auth.uid())` for caller identity. Never authorize from `raw_user_meta_data`, client role flags, or editable profile fields.
- UPDATE policies require both `USING` and `WITH CHECK`; prevent author, presence, owner, and status reassignment.
- Revoke client write access to moderation fields, verification fields, role assignments, counters, and publication timestamps.
- Avoid broad `SECURITY DEFINER` functions. If a privileged function is unavoidable, place it outside exposed schemas, set a safe search_path, validate auth.uid(), restrict EXECUTE grants, and test the exact caller matrix.
- Public profile/feed queries must use a safe projection, not select all columns from `profiles`.

### Post visibility predicate

A post is readable only when all applicable conditions pass:
1. status is published;
2. visibility is public, or caller is an eligible follower, or caller is the author;
3. neither side is blocked by the other;
4. post is not hidden by moderation;
5. if presence-authored, presence is active and caller's relationship does not bypass its audience rules.

Anonymous access is limited to published public posts and safe public fields. Private/follower media must use authorized delivery (for example, short-lived signed URLs after an access check), never an unrestricted public object URL.

### Membership and moderation

- Presence members can act only within their assigned role and active membership.
- Owner/admin/editor permissions are explicit and tested per operation; analyst is read-only.
- Moderators are assigned through a trusted server-side role system, never a user-editable profile attribute.
- Reports and moderation events are not publicly enumerable.
- Blocks must prevent profile discovery, follow creation, comments, reactions, reposts, and feed inclusion according to a documented bilateral policy.

## 4. Storage contract

Create a dedicated private social-media bucket only after the schema and policies are reviewed.

- Object path format: `<auth.uid()>/<draft-or-post-id>/<random-object-id>`; never trust a path supplied by another user.
- Enforce allowed MIME types, maximum file size, image dimensions, video duration, and upload count at the trusted boundary.
- Storage INSERT/SELECT/UPDATE/DELETE policies must align with post ownership, presence membership, and post visibility.
- Do not use product-media or store-media buckets for social posts.
- Define cleanup for abandoned drafts, failed posts, removed content, account deletion, and moderation retention.
- Strip or avoid exposing EXIF/location metadata where appropriate. Generate thumbnails/transcodes in a trusted processing path.

## 5. Feed and pagination

The first feed is chronological, not algorithmically ranked. Use keyset pagination ordered by `published_at DESC, id DESC`; add a matching composite index. Apply visibility, block, mute, and moderation filters before returning rows. Avoid unbounded reads and offset pagination.

Sponsored placements must be represented separately and visibly labeled. They must not be disguised as organic posts.

## 6. Migration and rollout sequence

1. Snapshot migration history and inspect the exact live definitions of profile, role, store, store-team, and store-creation RPC contracts.
2. Write compatibility tests for existing personal users, merchant users, store owners, and team members.
3. Decouple person identity from merchant capability without deleting legacy role data or weakening store policies. This is a separate migration and requires explicit review.
4. Add managed-presence tables and membership policies.
5. Add publishing, media metadata, community, safety, and moderation tables with RLS and indexes.
6. Create the private social-media bucket and matching Storage policies.
7. Test RLS using anonymous, author, follower, non-follower, blocked user, store owner, collaborator, presence editor, and moderator identities.
8. Only then implement upload, publish, and chronological feed services/UI behind a controlled rollout.

## 7. Required test matrix

| Scenario | Expected result |
|---|---|
| Anonymous reads a public published post | Allowed; safe fields only |
| Anonymous reads followers/private post | Denied |
| Authenticated non-follower reads followers-only post | Denied |
| Follower reads followers-only post | Allowed unless blocked or moderated |
| Blocked user reads/engages with blocker content | Denied according to bilateral block policy |
| User inserts post with another author's ID | Rejected; author derived from auth.uid() |
| User publishes as a presence without membership | Rejected |
| Editor publishes for an active presence | Allowed within assigned scope |
| Analyst edits presence or publishes | Denied |
| Client sets post status to published or changes author | Rejected |
| User uploads to another user's storage path | Denied |
| Removed/under-review post appears in public feed | Never |
| Store creation for legacy personal account | Existing commerce permissions preserved; person profile remains intact |
| Existing merchant owner/team member signs in | Same Auth identity and existing store access preserved |

## 8. Explicit non-goals for this blueprint

- No SQL has been applied or generated as an executable migration.
- No production schema, data, RLS policy, Storage bucket, or Auth setting has been changed.
- No publish button or mock social feed should be exposed until the backend contract exists and passes the test matrix.
- No changes to the main branch or deployment are part of this step.

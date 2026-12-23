# Arownd Social Backend Readiness — Live Read-Only Review

**Reviewed:** 2026-12-24  
**Supabase project:** existing Arownd project  
**Method:** read-only schema, bucket, and policy inspection. No schema or data changes were made.

## Findings relevant to the first social release

### Existing identity and commerce foundations

- `public.profiles` is linked to `auth.users` through `user_id`, and includes `username`, `avatar_url`, `is_public`, and `account_type`.
- The live `account_type` enum currently contains `personal` and `merchant`.
- `public.user_roles` currently uses the `customer` and `merchant` role enum.
- `public.stores` is owned through `owner_id` and has existing store-team relationships.
- The live store-insert policy requires the caller to have the merchant application role. Therefore, changing the UI alone does not complete the one-account / capability model.
- Existing profile RLS policies are self-oriented. Public discovery should use a deliberately designed safe projection rather than exposing the full `profiles` row.

### Social schema gap

The read-only table-name scan found no general social-post, follow, reaction, comment, feed, block, mute, or brand-directory tables. Existing feedback and team-task comments are not a social network and should not be repurposed.

### Media storage gap

The current Storage buckets include profile avatars, product media, store media, receipts, and support/dispute attachments. There is no dedicated social-media bucket. Current image buckets have their own MIME allow-lists and file-size limits; the current bucket inventory does not provide a video upload policy suitable for a social feed.

Do not upload social content into product or store buckets. Social media needs a dedicated bucket, scoped object paths, MIME and size limits, ownership checks, and deletion/moderation lifecycle rules.

### Authorization findings

- The existing store policies demonstrate why social ownership must not be inferred from a client-selected profile or a user-editable account metadata field.
- Social inserts must derive authorship from `auth.uid()`.
- Managed business and creator presences require explicit owner/member relationships.
- Follow-only reads must account for blocks, privacy, and moderation state.
- Storage object access and post-row access must be designed together; a private post cannot rely on a public media URL.

## Required backend design before a publish screen is enabled

1. Resolve account-type and merchant-role coupling while preserving existing merchant accounts and team memberships.
2. Define managed presence ownership and membership.
3. Define posts, media metadata, entity references, follows, reactions, comments, saves, blocks, mutes, and moderation records.
4. Add a dedicated social-media bucket with upload and read policies aligned to post visibility.
5. Add indexes for chronological cursor pagination and relationship lookups.
6. Test RLS as anonymous, author, follower, non-follower, blocked user, store owner, store collaborator, and moderator.
7. Verify that creating a store does not silently remove a person's public-profile identity or change their sign-in identity.

## Safety boundary

This document is a readiness review, not a migration. No SQL DDL, migration, bucket creation, data update, policy change, or deployment was executed. A reviewed migration set and explicit authorization are required before any live backend change.

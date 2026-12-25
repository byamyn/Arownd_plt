# Unified Person Identity: Database Migration Plan

## Product invariant

Arownd has one authenticated person identity per account. A person can browse and buy by default, open a store, join store teams, and use other platform capabilities without creating or switching to a different account.

The authentication identity remains `auth.users.id`, with one matching `profiles.user_id`. A store, team membership, or operational permission is a capability/resource relationship, not a different account type.

## Read-only production inventory

Inspected the connected Arownd Supabase project on 2026-12-25. No database writes or migrations were performed.

- Database engine: PostgreSQL 17.
- `public.profiles.account_type` currently has 7 `merchant` rows and 3 `personal` rows.
- `public.user_roles` currently has 7 `merchant` role rows and 3 `customer` role rows.
- The 7 merchant-classified profiles each have one owned store and a store-team membership. The 3 personal-classified profiles have no owned store or team membership.
- The current live schema no longer contains the retired delivery-company account model.
- The latest migration recorded in the connected database is `20261127161033`. The offer-likes/comments migration on the current GitHub development line is not applied to the connected database.

The account-type distribution is a legacy label; it is not a reason to create, merge, or replace authentication identities. The database audit did not attempt to infer whether two different auth users represent the same human.

## Live database dependencies that must be replaced before dropping account_type

The read-only catalog inspection found these active dependencies:

1. `public.handle_new_user()` reads `raw_user_meta_data.account_type`, writes `profiles.account_type`, and assigns either `customer` or `merchant` at signup.
2. `public.create_my_store(...)` and `public.create_my_store_for_account(...)` promote the profile by updating `account_type` to `merchant`. Store creation should instead create the store and grant the merchant capability only.
3. `public.get_my_account_type()` exposes the legacy classification.
4. `private.guard_merchant_product_metadata_update()` calls `get_my_account_type()` in addition to checking the merchant role and store ownership.
5. `public.set_my_profile_visibility(boolean)` checks the account type even though all remaining account types are eligible for public profile visibility.
6. `private.sync_public_personal_profile()` filters the public profile projection by account type.
7. Three policies on `storage.objects` (store-media upload, update, and delete) require `profiles.account_type = 'merchant'` as well as the merchant role and store ownership.

The repository history also contains earlier definitions and policies that use account type in store creation, product editing, media quotas, review-related store checks, and public-profile synchronization. The final migration must replace the active definitions in the deployed schema and ensure a fresh migration replay reaches the same final schema.

## Target model

- Every profile is one person identity; no `personal`, `merchant`, or other account-type field.
- Every authenticated person receives the default customer/buyer capability. Buying must not depend on owning a store.
- `user_roles.role = 'merchant'` remains an operational capability for store owners, not an account type.
- Store access is determined by `stores.owner_id` and `store_team_members` plus the existing scoped team permissions.
- Other future capabilities (including delivery work) must attach to the same `auth.users.id`; they must not create a separate login identity.
- Existing auth user IDs, profile IDs, stores, offers, orders, team memberships, and ownership links must remain unchanged.

## Required migration sequence

1. Replace the signup trigger so legacy clients may continue sending an `account_type` metadata field, but the server ignores it, creates one profile, and assigns the default buyer capability.
2. Replace both store-creation RPCs so they retain their existing validation and transactional behavior but never mutate an account-type field. Store creation grants the merchant capability after all validation succeeds.
3. Replace merchant product metadata guards to rely on the existing merchant capability and store ownership checks, not account classification.
4. Replace profile-visibility and public-profile synchronization functions so public visibility depends on the profile's visibility setting, not an account type.
5. Replace the three store-media policies while preserving authenticated ownership, storage path, and merchant capability checks.
6. Backfill the default buyer capability for every existing profile without removing merchant roles or team permissions.
7. Drop `get_my_account_type()`, remove the `profiles.account_type` column, and drop the `public.account_type` enum only after all dependencies are replaced.
8. Verify catalog dependencies, functions, triggers, views, RLS policies, and storage policies contain no remaining account-type references. Regenerate database types and run the full CI suite.

## Safety boundaries

- Do not merge or consolidate auth users based on account type.
- Do not change `auth.users.id`, `profiles.user_id`, store ownership, order ownership, or team membership IDs.
- Do not remove merchant or store-team authorization; remove only the identity classification.
- Do not apply this migration to the live database as part of this branch task.
- Do not merge this work into `main` or deploy it without explicit approval.

## Tooling blocker

The current execution environment does not have the Supabase CLI installed, and an attempt to invoke it through `npx` timed out. Per the Supabase migration workflow, the SQL migration file must be created with `supabase migration new`; therefore no hand-named migration file has been added. The application-side compatibility changes can be reviewed independently while migration generation remains blocked on CLI availability.

## Separate security finding

The read-only Supabase table inspection reported a critical advisory: RLS is disabled on `private.arownd_aide_quota_state`. This was not changed. Enabling RLS without first defining and validating its intended policies could break quota operations, so it should be handled as a separate security task with an explicit policy review.

# Arownd — Identity and Store Compatibility Review

**Review date:** 2026-12-24  
**Branch:** `feature/global-platform-foundation`  
**Method:** Read-only inspection of live Supabase metadata, migration history, policies, functions, and triggers.  
**Scope:** Decide how to preserve the existing commerce system while evolving Arownd into a one-account social-business network.

> No SQL, schema, data, policy, Storage, Auth, or deployment changes were made by this review.

## 1. Executive decision

Arownd already has one Supabase Auth identity per person. The current store workflow does not create a second login or a second Auth user. It adds merchant capability to the same user by updating `profiles.account_type` and inserting a `merchant` row into `user_roles`.

**Do not remove or rename `account_type`, `user_roles`, or existing store-team structures in the first social migration.** They are embedded in live store creation, catalog, order, media, and RLS authorization. First introduce the social identity/presence model additively, then migrate individual consumers only after compatibility tests prove the replacement is equivalent.

The near-term product contract remains: one sign-in identity, many capabilities, and separately permissioned managed entities.

## 2. Verified live schema facts

### Person identity

- `auth.users` is the login identity.
- `public.profiles.user_id` is a unique FK to `auth.users.id`.
- `profiles.account_type` is a two-value enum: `personal`, `merchant`.
- `public.user_roles` stores the existing `customer` and `merchant` application roles.
- The `user_roles` SELECT policy exposes only the caller's own role rows.
- The `profiles` table has RLS enabled and its current INSERT, SELECT, and UPDATE policies are self-scoped.
- The profile row contains private fields such as phone and location. Do not expose the whole row for social discovery.

### Existing store ownership and teams

- `public.stores.owner_id` references `auth.users.id`.
- `public.store_team_members` stores `store_id`, `user_id`, and a text `role`; it is a separate membership system from `public.user_roles`.
- The store-team read policy permits the member to read their own membership and the store owner to read memberships for their store.
- The private `is_store_team_member(store_id)` helper currently treats `owner`, `admin`, and `staff` as store-team membership for its defined access checks.
- A store trigger synchronizes the store owner into the store-team membership structure after store insert or owner change. Do not create a competing owner-membership path without reconciling this trigger.

### Store creation behavior

The live `create_my_store_for_account(...)` RPC is SECURITY DEFINER with an empty search_path and performs important server-side validation. It:
1. requires an authenticated user with confirmed email;
2. validates store input, phone/country consistency, and region/category/subcategory membership;
3. locks and reads the caller's existing profile;
4. creates the store with `owner_id = auth.uid()`;
5. updates the same profile's `account_type` to `merchant`;
6. inserts the `merchant` application role if the user does not already have it.

The older `create_my_store(...)` RPC also updates account type and adds the merchant role. Do not change one RPC while leaving another active and callable.

### Store authorization dependencies

The live store INSERT policy requires both `owner_id = auth.uid()` and `has_role(auth.uid(), 'merchant')`, and forces new stores to be unverified. The helper `has_role` checks the caller's own role row.

The live migration history and function inventory show merchant-role dependencies across store creation, merchant product/offer operations, media handling, analytics, order lifecycle, disputes, and other commerce operations. A social migration must not delete the merchant role or replace it with a UI-only flag.

### Public profile projection — important clarification

The profile trigger `sync_public_personal_profile` maintains the private safe projection `private.public_personal_profiles`. Its current function explicitly includes both `personal` and `merchant` account types when `is_public = true`.

Therefore, **the current function does not remove a public profile solely because the account type becomes merchant**. Earlier planning language that implied merchant conversion itself removes the public-personal projection was too broad. The real architectural concern is that one field is being used as a legacy account classification while the same person now has multiple capabilities. Preserve the projection behavior and test it during any future refactor.

## 3. Current authorization map

| Existing concept | Current responsibility | Migration rule |
|---|---|---|
| `auth.users` | Person sign-in and session | Keep as sole person identity |
| `profiles` | Person profile and market settings | Keep person-owned; never turn into a store profile |
| `profiles.account_type` | Legacy personal/merchant classification | Retain during compatibility period; do not use as new social authorization |
| `user_roles` | Existing customer/merchant application capabilities | Preserve while commerce functions and policies depend on it |
| `stores.owner_id` | Store ownership | Remains authoritative for current store owner |
| `store_team_members` | Store collaborator membership | Preserve; reconcile roles before unifying membership models |
| `team_teams` and related team tables | Arownd's internal team/task system | Not a replacement for store teams or social presences |
| `private.public_personal_profiles` | Safe public profile projection | Keep private source fields out of social queries |

## 4. Safe target evolution

### Phase A — additive social identity foundation

Introduce a new managed-presence layer without changing existing commerce authorization:

- Person profile remains keyed by the existing Auth user.
- A managed presence represents a creator, business/organization page, or verified official brand presence.
- Presence memberships explicitly connect existing Auth users to managed presences with scoped roles.
- A store may be linked to a business presence through a real FK association after reviewing whether one store may belong to multiple presences and whether a presence may manage multiple stores.
- Existing store ownership and store-team membership remain authoritative for current store operations.
- Existing `merchant` role remains as a compatibility capability until all consumers are migrated.

Do not automatically create one managed presence per user or per store without a product decision on how personal creator identity and business identity relate.

### Phase B — dual-read / dual-write compatibility

Only after Phase A is tested in a non-production environment:

- On store creation, retain existing server-side validations and the existing owner assignment.
- Add the new presence/membership association in the same transaction only after ownership and duplicate-link rules are defined.
- Continue maintaining legacy `account_type` and `merchant` role while old policies and RPCs still depend on them.
- Add explicit reconciliation checks for existing store owners and store-team members.
- Never infer presence membership from editable profile metadata or client-provided IDs.

### Phase C — consumer-by-consumer authorization migration

For each merchant function or policy:
1. inventory every call site and permission predicate;
2. define the equivalent scoped presence/store permission;
3. add tests for owner, admin, staff, unauthorized user, and unrelated authenticated user;
4. migrate one operation family at a time;
5. retain the old role until no active policy/function/client depends on it;
6. only then consider removing the legacy classification in a separate reviewed change.

This is not a single global replacement of `has_role(..., 'merchant')`.

### Phase D — social publishing

Only after presence and content authorization are stable:
- permit person-authored posts using the Auth user ID;
- permit presence-authored posts only through active membership;
- keep store/product/offer references tied to existing commerce rows;
- enforce audience visibility, blocks, moderation state, and storage authorization on the server;
- expose publish UI only after RLS and media access tests pass.

## 5. Required regression matrix

| Identity / scenario | Required invariant |
|---|---|
| Personal user without store | Can sign in, maintain profile, and use social features allowed to a person |
| Personal user creates a store | Same Auth user ID and session; no second login |
| Existing merchant owner | Keeps store ownership, catalog, orders, and team access |
| Store collaborator | Keeps exactly the current store-team permissions |
| Customer who follows a store or creator | Follow does not grant management rights |
| Presence editor | Can publish/manage only the assigned presence scope |
| Presence analyst | Read-only; cannot publish or change settings |
| User removed from a team | Loses that team's permissions without losing personal account |
| Public profile is enabled, then store is created | Safe public projection remains present and contains no private profile fields |
| Store is deleted or ownership changes | Membership and managed-presence links are reconciled transactionally |
| Client submits a forged role or author ID | Rejected; trusted identity and membership are derived server-side |

## 6. Open decisions before executable migration

These are genuine product/schema decisions, not safe assumptions:

1. Can one person own multiple stores, or is the current one-store-per-owner restriction intentional?
2. Can one business presence link multiple stores?
3. Can multiple business presences link the same store?
4. Should store team members automatically become presence members, and if so which exact role mapping is valid?
5. Which actions can a presence editor perform: create posts only, edit all presence posts, delete posts, reply as the presence, or manage media?
6. How should a presence transfer or store ownership transfer affect historical post authorship?
7. Is a creator presence automatically available to every person, or created only when requested?

Do not bake answers to these questions into a migration until product rules are settled.

## 7. Migration and test gate

Before any executable migration is authored:

- inspect the full current definitions and grants for every affected RPC, trigger, RLS policy, and Storage policy;
- map all application references to `account_type`, `user_roles`, `has_role`, store owner, and store-team roles;
- compare live migration history with repository migration files;
- build a disposable Supabase development branch or isolated test database only after the owner explicitly approves any potential cost;
- test existing users and store/team fixtures before and after the migration;
- run Supabase security/performance advisors and the full mobile quality workflow.

**No production migration is authorized by this document.** The current phase is design and compatibility analysis only.

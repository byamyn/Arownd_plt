# Arownd — Task 2 Implementation Progress

**Branch:** `feature/global-platform-foundation`  
**Baseline:** Task 1 audit commit `b7d633cc2df31bc03e9293021e50a160eed06f79`  
**Current implementation commit:** `9607b845508642b642b6aab44e8d00dd54fd7154`

## Product rule

Arownd uses one sign-in identity per person. Social, creator, shopping, and business capabilities belong inside that signed-in experience. A store or brand page is a managed entity, not a second user login.

## Completed in this slice

- Removed the account-type choice from the new-user entry route. The legacy `/account-type` route now forwards to the single signup form.
- Routed login and invitation signup entry points directly to the same signup form.
- Kept the legacy `/signup-business` route as a compatibility redirect; it no longer creates a separate business signup.
- Updated Arabic and English signup copy to describe one Arownd account for connection, creativity, discovery, and shopping.
- Added a store-onboarding entry in the signed-in profile for accounts that do not yet manage a store. It opens the existing merchant onboarding path from the same login.
- Kept existing sign-in, store creation, merchant workspace, store team membership, and commerce services intact.

## Important backend finding

The live Supabase project was inspected with read-only queries. Its current store-creation RPC changes `profiles.account_type` to `merchant` and grants the merchant application role when a store is created. This is still the same Supabase Auth user ID and session, but it couples the legacy account classification to store ownership. A later read-only review confirmed that the current public-profile projection explicitly includes both personal and merchant account types when the profile is public; see `docs/AROWND_IDENTITY_STORE_COMPATIBILITY_REVIEW.md`.

The next identity-model step must separate the person account from business/creator capabilities without weakening existing store-owner, team-member, or RLS checks. Do not change the live database directly. A reviewed migration and tests are required before that backend contract is changed.

## Not implemented yet

- Social posts and media publishing.
- Follow graph, feed pagination/ranking, post reactions, comments, reposts, and saves.
- Block, mute, report, and moderation workflows for general social content.
- Creator profiles and business/organization pages distinct from store records.
- Editorial brand directory pages versus verified official brand accounts.
- Social-commerce post attachments that reference existing products, offers, and stores.
- Creator/business analytics, sponsorship controls, subscriptions, billing, and payouts.

These capabilities must be implemented as real authenticated and authorized features, not placeholder screens or mock interactions.

## Verification status

- GitHub confirms the implementation branch is 2 commits ahead of the Task 1 baseline and 0 commits behind it.
- Changed paths were fetched again from the branch after commit.
- No GitHub Actions workflow run was associated with the implementation commits.
- TypeScript, lint, unit tests, Expo Doctor, native builds, and device flows have not been run in this environment.
- No Supabase migration was applied, no production data was changed, and no deployment was performed.

## Next engineering sequence

1. Design and test the person-account / capability / managed-entity model against the live schema and current RLS contracts.
2. Add a safe, reviewable social-content schema and moderation foundation.
3. Implement the first real social publishing and feed slice.
4. Add follow relationships and post interactions with privacy and abuse controls.
5. Connect posts to existing commerce records without duplicating products, offers, stores, or checkout logic.
6. Expand into creator/business profiles, brand directory and verification, discovery, and monetization after the foundations are secure.


## Continued implementation — social content contract

- Added `mobile/lib/social-content.ts` with typed post visibility, media draft, and commerce-reference contracts.
- Added validation that a post contains text or media, media uses a supported image/video MIME type and a storage path, and commerce references have IDs.
- Added a payload builder that trims draft fields, de-duplicates entity references, and deliberately omits any client-supplied author/user ID. The database must derive authorship from `auth.uid()`.
- Added Vitest coverage for empty drafts, text-only posts, media-only posts, invalid media, MIME mismatches, invalid references, normalization, and author-ID omission.
- Added this branch to the existing mobile quality workflow's push filters so TypeScript, ESLint, Vitest, Expo Doctor, and Android release configuration checks can run against this feature branch.

**Boundary:** This is a tested-by-design contract and unit-test addition, not yet a live publishing/feed feature. No social tables or storage buckets have been created, and no post can be published from the app yet. The database schema, RLS policies, media upload policy, moderation model, and feed service must be reviewed and implemented before exposing a publish UI.


## Live backend readiness review

- Inspected the current Supabase schema, relevant RLS policies, and Storage bucket inventory using read-only queries.
- Confirmed the existing identity / commerce coupling: `profiles.account_type` and `user_roles.role` still distinguish personal/customer from merchant, and the live store insert policy requires the merchant role.
- Confirmed there is no dedicated social-media bucket and no general social graph/content schema in the live database table inventory.
- Recorded the findings and required safeguards in `docs/AROWND_SOCIAL_BACKEND_READINESS.md`.
- Ran a local Node assertion harness against the social-content contract logic: 9 assertions passed. The repository's Vitest suite, TypeScript, ESLint, Expo Doctor, and native build have not yet been run.
- GitHub Actions returned no workflow run for the feature-branch push, so there is no CI result to report.

**Next implementation gate:** finish the identity/capability migration design and the social schema/RLS/storage design. Do not expose a publish action until the backend and storage controls exist and are tested.


## Continued work — identity and store compatibility review

- Re-inspected the live Supabase table metadata, migration history, profile/store RLS policies, store-creation RPCs, and relevant triggers using read-only queries.
- Added `docs/AROWND_IDENTITY_STORE_COMPATIBILITY_REVIEW.md` with verified existing identity, store-owner, store-team, merchant-role, and public-profile projection behavior.
- Confirmed that store creation retains the same Auth user and adds merchant capability; the existing store RPCs update `profiles.account_type` and add the `merchant` role.
- Confirmed that the store INSERT policy and multiple commerce functions still depend on the merchant role. Removing that role now would break current store/catalog/order authorization.
- Confirmed the store-owner synchronization trigger and the separate store-team membership model; these must be preserved or explicitly reconciled before introducing managed business presences.
- Corrected the earlier public-profile statement: the current safe projection explicitly includes both `personal` and `merchant` account types when `is_public = true`. Merchant conversion alone does not remove that projection.
- The recommended path is additive: establish managed presences and memberships first, dual-write only after tests, migrate individual authorization consumers, and retire legacy account classification only after no consumers depend on it.

**Boundary:** This remains design and read-only compatibility analysis. No production schema, migration history, RLS policy, Storage bucket, Auth setting, or deployment was changed. No executable migration has been authored or applied.

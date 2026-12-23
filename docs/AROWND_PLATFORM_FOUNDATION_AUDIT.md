# Arownd — Platform Foundation Audit (Task 1)

**Date:** 2026-12-23  
**Repository:** `byamyn/Arownd_plt`  
**Audited branch:** `feature/global-platform-foundation`  
**Base comparison:** `main`  
**Starting commit:** `a24f4703898ca82855a38c4cdd63ba44d1f327ba`  
**Method:** Read-only source inspection through GitHub. No application runtime, device test, CI run, or live Supabase query was performed in this task.

## 1. Executive conclusion

Arownd should be evolved in place. The current repository contains a substantial Expo / React Native marketplace and merchant platform. Replacing it would discard working identity, commerce, fulfillment, store-management, notification, localization, and security work.

The correct direction is an incremental evolution into a **creative business social network with integrated social commerce**. Social identity, creator/business publishing, discovery, community interactions, and commerce should become connected capabilities within the existing product—not separate apps and not a cosmetic feed layered over the current store.

**Task 1 is an audit and architecture recommendation only.** No application feature, schema, migration, deployment, or production data was changed.

## 2. Branch and repository baseline

- The requested branch exists: `feature/global-platform-foundation`.
- GitHub comparison reports `main` and the requested branch as identical at the start of this audit: 0 commits ahead and 0 behind.
- The repository is a pnpm workspace. The mobile app is `mobile/`, an Expo SDK 58 / React Native application using Expo Router, React 19, TanStack Query, and Supabase JS.
- Other relevant areas include `supabase/` (configuration, Edge Functions, and migrations), `lib/` (API specification / database libraries), `artifacts/api-server/`, and `website/`.
- The mobile package currently exposes scripts for typecheck, Vitest, Expo Doctor, ESLint, and npm audit. These commands were not executed because this task used remote source inspection rather than an executable checkout.

## 3. What already exists

### 3.1 Identity and accounts — present

Verified source includes:
- Personal and merchant account registration and login.
- Supabase Auth session handling and secure session storage.
- Profile data, avatar upload, account settings, and account deletion flows.
- Usernames with a claim flow and immutable username identity after claim.
- Optional public personal profile visibility. The database migration creates a deliberately limited public projection rather than exposing the full private profile.
- Merchant access and store-team membership roles.

**Assessment:** This is a usable identity foundation. It should be extended to support creator, brand, business, and organization identities without casually replacing the existing account model or conflating a person with a store.

### 3.2 Marketplace and commerce — present

Verified app routes and services include:
- Home product discovery and catalog search.
- Store discovery and store detail pages.
- Product details, offers, product images, favorites, and approved reviews.
- Cart, checkout, order history, and order details.
- Country / region selection and market-aware catalog and checkout services.
- Merchant onboarding, store settings, product management, order management, team access, and business analytics.
- Delivery / fulfillment and support / dispute workflows.

**Assessment:** This is the core to preserve. Future social posts should be able to reference existing product, offer, and store records rather than creating duplicate commerce records.

### 3.3 Social-adjacent capabilities — partial

Verified source includes:
- Public profile preview (opt-in) and usernames.
- Store social links and public store pages.
- Product/store favorites.
- Product and store reviews.
- Content reporting for reviews, products, stores, and users at the database layer.
- Push notifications and in-app notifications.
- Support conversations and merchant dispute chat.

These features do not by themselves constitute a social network. Favorites are not post likes; reviews are not general comments; support chat is not direct messaging; and store social links are not a follow graph.

### 3.4 Discovery and navigation — commerce-first

The current customer navigation is centered on Home, Cart, Map, and Account. Explore/search is available as a route and from the header. The Home screen's inspected implementation renders product cards and product interactions, including double-tap favorite behavior.

**Assessment:** The current home experience is a product-discovery surface, not a mixed social feed. Navigation and the home information architecture will need a carefully staged evolution.

### 3.5 Localization and global-market foundation — partial

- Arabic and English message dictionaries and language state are present.
- RTL/LTR direction is wired into the root layout.
- Country and region services and country-aware market logic exist in the codebase and migration history.
- The store detail code currently has a hard-coded timezone map for DZ, MA, EG, SA, and AE.

**Assessment:** There is a foundation for internationalization and market configuration, but this source review does not establish that Arownd is ready for global operations. Country activation, currency, tax, shipping, payment methods, legal requirements, moderation coverage, translations, and support need separate market-readiness checks.

## 4. Social-network capabilities not found in the inspected mobile source / migration inventory

The following first-class systems were not found in the inspected route, service, component, and migration-name inventory:

1. General user / creator / brand publishing (posts with text, images, and video).
2. A social feed with ranking, pagination, and personalized discovery.
3. Follow / unfollow relationships and follower / following lists.
4. Post-level likes / reactions and general comments / threaded replies.
5. Share / repost / save semantics for social posts.
6. Creator or brand public profile timelines and content tabs.
7. Direct user-to-user messaging and conversation inbox.
8. Stories or short-form creator content.
9. A standalone brand directory with editorial brand pages and official-ownership verification distinct from merchant stores.
10. Creator / brand audience analytics and monetization tooling.
11. Advertising campaign management, sponsored placement controls, and ad disclosure.

This is a **Not found in the inspected source**, not proof that no partial experiment exists anywhere in the repository or an external service. These capabilities should be rechecked against the complete source and live backend before implementation.

## 5. Important distinctions for the future product model

Arownd must not collapse these concepts into one record:

- **Person account:** a human identity with privacy and safety controls.
- **Creator profile:** a person or team publishing original content.
- **Business / organization account:** an entity representing a company or business.
- **Brand directory page:** an editorial information page created by Arownd; it must not imply official ownership.
- **Verified official brand profile:** an account whose authority to represent the brand has been verified.
- **Merchant store:** a commerce entity that owns catalog / offers and fulfills orders.
- **Product / offer:** existing commerce entities and their market-specific availability.
- **Social post:** a content object that can optionally reference an existing product, offer, store, brand, or place.

A brand can have a directory page without having an official account or a store. A merchant store can be linked to a verified business or brand identity, but the relationship must be explicit and verified where required.

## 6. Monetization findings

The current code contains merchant order analytics, but the inspected app does not show a creator monetization or advertising platform. A migration is explicitly named `no_commission_and_merchant_history_archive`; therefore, do not assume that a platform commission model is currently enabled. The old wallet system was also removed in later migration history.

Potential future revenue streams to evaluate—not currently verified as implemented—include:
- Clearly disclosed sponsored business / brand placements.
- Paid business and creator subscriptions with defined benefits.
- Business promotion and campaign tools.
- Optional commerce transaction fees only after the existing commercial policy is deliberately reviewed.
- Premium analytics and workflow tools.

Do not introduce paid ranking or advertising without ad labeling, user controls, eligibility rules, billing / refund policy, fraud controls, and measurable separation between organic and sponsored discovery.

## 7. Architecture and safety constraints

1. Preserve the existing Supabase Auth and account identity foundation.
2. Preserve the existing store, product, offer, cart, checkout, order, review, fulfillment, notification, and support contracts unless a separately reviewed change is necessary.
3. Do not duplicate product / store / offer records to support social content. Posts should reference existing commerce entities through explicit, validated relations.
4. Keep authorization in backend policies and server-side operations. Hiding a button in the app is not authorization.
5. Treat public profile visibility as an explicit privacy choice. Do not expose email, phone, addresses, orders, or private account fields in public profile APIs.
6. Design content moderation before opening general publishing: reporting, blocking, muting, removal / appeal workflow, rate limits, spam prevention, media validation, and moderator auditability.
7. Avoid broad RLS policy changes. New social data requires least-privilege policies and tests for owner, follower, non-follower, blocked user, moderator, and anonymous access.
8. Do not put service-role credentials in the mobile client.
9. No production database changes, migrations, reset, push, repair, or deployment are authorized by this audit.
10. Keep Arabic RTL and English LTR behavior as first-class requirements; add language coverage only with complete UI and content review.

## 8. Recommended evolution sequence (for Task 2 planning)

### Foundation A — product architecture and identity
- Define account/profile types and explicit links between people, creators, businesses, brands, and stores.
- Define public/private profile fields and verification states.
- Define content ownership, visibility, and moderation states.

### Foundation B — social publishing and interaction
- Add a minimal post model supporting text and media, with strict validation and storage controls.
- Add follow relationships and a paginated feed.
- Add post reactions and comments with abuse controls.
- Add block / mute / report controls and moderator workflows before broad release.

### Foundation C — social-commerce integration
- Allow posts to reference existing products, offers, and stores.
- Provide product / store cards within posts and deep links into existing product and checkout journeys.
- Preserve current cart and order behavior; social content must not bypass commerce validation.

### Foundation D — discovery and creator/business tools
- Add discovery surfaces for people, creators, brands, stores, and posts.
- Build brand directory pages separately from official profiles and merchant stores.
- Add business / creator analytics only after event definitions and privacy rules are agreed.

### Foundation E — monetization and market expansion
- Pilot transparent sponsored content and paid business tools.
- Add billing and payout architecture only after jurisdiction, tax, payment, refund, and fraud requirements are defined.
- Enable additional countries only after local commerce and compliance readiness.

This is a dependency sequence, not permission to start implementation. The exact MVP scope and acceptance criteria must be approved before Task 2.

## 9. Gaps and verification work still required

This task did not:
- Execute the app, unit tests, lint, typecheck, Expo Doctor, or builds.
- Trace every screen through every service, RPC, table, trigger, and RLS policy.
- Compare all 224 repository migration files with the live Supabase schema and migration history.
- Verify live Edge Function deployment, secrets, webhook configuration, or push delivery.
- Inspect current production analytics or actual user behavior.
- Verify the global market list and operational readiness of each country.

The repository contains 224 migration files in the inspected branch. The presence of these files is not proof that they have all been applied to the live project or that they match its current schema. The repository's own restoration status warns against treating its migration snapshot as a verified live baseline.

## 10. Task 1 exit result

- [x] Confirm requested GitHub branch exists.
- [x] Confirm branch starts identical to `main`.
- [x] Map current mobile app routes, components, services, and core journeys.
- [x] Identify existing identity, commerce, merchant, localization, and social-adjacent foundations.
- [x] Identify major social-network and monetization capabilities not found in the inspected source.
- [x] Record preservation, privacy, moderation, and backend-security constraints.
- [x] Prepare a staged evolution plan for the next task.
- [ ] Runtime and live-backend verification remain outstanding and must be completed before implementation decisions that depend on them.

**Task 1 status:** Source audit documented. No product code or database was changed.

**Next action:** Wait for the owner to explicitly authorize Task 2.

# Arownd — Social Platform Foundation Design (Draft)

**Status:** Engineering design draft for Task 2.  
**Scope:** Target model only; this document does not create or apply database changes.

## 1. Non-negotiable product model

- One Supabase Auth user and one sign-in session per person.
- Shopping, publishing, following, commenting, creating, and managing a business are capabilities inside that same account.
- A person remains a person even when they own a store, publish as a creator, or help manage an organization.
- Stores, creator presences, organizations, and brand profiles are managed entities linked to the person account. They are not additional login accounts.
- Ownership, team membership, verification, and moderation are explicit backend relationships. A UI switch or editable user metadata must never grant privileges.

## 2. Separate identity from capabilities and entities

### Person identity
Continue using the existing `auth.users` identity and `public.profiles` person record. Keep private fields private. Public profile visibility must remain an explicit user choice and must not disappear merely because the person creates a store.

### Managed presences
Introduce a common managed-presence concept only if the schema review confirms it reduces duplication without breaking existing store contracts. A presence represents an entity that can publish or be discovered; examples include:
- Creator presence linked to a person.
- Business / organization presence linked to one or more authorized people.
- Store presence linked to the existing `stores.id`.
- Verified official brand presence linked to a verified claimant.

Do not force these entities into one polymorphic table if doing so weakens foreign keys, RLS, or domain clarity. Existing store records remain the commerce source of truth.

### Brand directory
Keep two distinct concepts:
1. Editorial directory entry created and maintained by Arownd. It must be visibly described as informational and not imply official ownership.
2. Official brand presence, enabled only after a documented ownership / representative verification process.

A directory entry can exist without an official account or store. An official brand presence can link to one or more existing stores through an explicit reviewed relationship.

## 3. Social content domain

The first social MVP should support:
- Text posts.
- Image and video media with server-validated type, size, ownership, and storage paths.
- Optional references to existing products, offers, stores, and brand presences.
- Public, followers-only, and author-only visibility.
- Draft, published, under-review, removed, and archived states.
- Post-level reactions, comments, threaded replies, saves, and reposts.
- Follow / unfollow.
- Block and mute.
- User reporting and moderator review / appeal records.

Posts must reference existing commerce records. Do not duplicate product, offer, store, price, inventory, or checkout data in social tables. A post attachment is a reference and a presentation snapshot only where a deliberate immutable audit snapshot is required.

## 4. Authorization and privacy requirements

- Derive the caller from `auth.uid()`; never authorize from `raw_user_meta_data` or user-editable JWT metadata.
- Use explicit ownership / membership rows for business and creator permissions.
- RLS must distinguish author, follower, non-follower, blocked user, moderator, and anonymous access.
- A block must override follows and public discovery for the blocked relationship in both directions where appropriate.
- A user must not be able to see follower-only posts merely by changing client parameters.
- Public profile queries must not expose email, phone, address, order, cart, or private account fields.
- Moderation actions and official-brand verification must be auditable and restricted to trusted server-side or explicitly authorized moderator paths.
- Avoid broad `SECURITY DEFINER` functions. Where one is required, constrain schema, search path, execute grants, caller checks, and row-level scope.
- Use keyset pagination for feed and comment lists; do not rely on unbounded client-side table reads.
- Add rate limits and abuse controls for post creation, follows, reactions, comments, reports, and media uploads.

## 5. Suggested first schema groups

Names are conceptual and must be reconciled with the live schema before any migration is authored.

| Domain | Candidate records | Purpose |
|---|---|---|
| Managed presences | creator/business presence + memberships | Capabilities and entity ownership |
| Brand directory | editorial brand entries + official claims | Non-official directory vs verified representation |
| Publishing | posts + post media + post entity references | General content |
| Community | follows + reactions + comments + saves + reposts | Social graph and interactions |
| Safety | blocks + mutes + reports + moderation events | User controls and moderation |
| Discovery | feed indexes / ranking events | Paginated organic discovery |

Do not create a second user table or separate authentication system for merchants, creators, buyers, or brands.

## 6. Feed and commerce integration

- Begin with a chronological, cursor-paginated feed. Ranking should be added only after event definitions, abuse monitoring, and user controls exist.
- Exclude content hidden by block, mute, moderation state, or visibility rules before ranking.
- Sponsored content must be a separate, clearly labeled placement type; it must never be blended into organic ranking without disclosure.
- Product and store cards in posts must resolve through the existing commerce services and obey current market, inventory, price, and checkout rules.
- Opening a product from a post must use the existing product details and checkout journey.

## 7. Delivery order

1. Reconcile the live account / role / store contracts and remove account-type coupling safely while preserving legacy merchant users.
2. Add managed-presence ownership and membership foundations.
3. Add content storage and moderation foundations.
4. Add post publishing and a cursor-paginated chronological feed.
5. Add follows, reactions, comments, saves, reposts, blocks, and mutes.
6. Connect posts to existing commerce records.
7. Add brand directory and official-claim verification.
8. Add creator/business analytics and monetization only after privacy, billing, fraud, tax, and market requirements are defined.

## 8. Required verification before backend rollout

- Compare migration history and live schema before writing a migration.
- Test RLS as owner, collaborator, follower, non-follower, blocked user, moderator, and anonymous caller.
- Test account conversion / store creation for existing personal and merchant accounts.
- Verify that public profile visibility persists after a person creates or joins a store.
- Verify that one person can manage multiple authorized presences without creating another Auth user.
- Test media upload limits, content reporting, moderation removal, and appeal paths.
- Do not apply migrations to production until the owner explicitly authorizes the exact change and rollout.

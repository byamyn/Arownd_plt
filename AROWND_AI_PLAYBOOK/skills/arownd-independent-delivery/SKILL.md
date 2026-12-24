---
name: arownd-independent-delivery
description: Design Arownd's independent local courier capability and task assignment system with safe eligibility, geographic coverage, dispatch, privacy, proof of delivery, and integration with existing merchant orders.
---

# Arownd Independent Delivery Network

## Mission

Add an optional independent courier capability to the existing Arownd account. A person may become eligible to accept local delivery tasks from stores or individuals without creating a separate login or requiring permanent membership in a central delivery company.

## Required context

Read:
- AROWND_AI_PLAYBOOK/CURRENT_STATE.md
- AROWND_AI_PLAYBOOK/PRODUCT_VISION.md
- AROWND_AI_PLAYBOOK/ARCHITECTURE_MAP.md
- AROWND_AI_PLAYBOOK/AI_AGENT_RULES.md
- .github/skills/supabase-engineering/SKILL.md
- .github/skills/security-engineering/SKILL.md
- .github/skills/arownd-ux-testing/SKILL.md

Inspect the current merchant-managed delivery and order tracking implementation before designing new tables or RPCs.

## Unresolved product decision

Do not assume whether the first release handles:
- delivery of commerce orders only; or
- commerce orders plus general person-to-person errands and item delivery.

If this choice changes the task model, liability, identity checks, or user interface, ask the product owner before implementation. Default analysis should scope the smallest commerce-order delivery slice.

## Core domain model to evaluate

- Courier capability and eligibility state.
- Courier profile and verified contact details.
- Service area, distance/radius, and operating availability.
- Delivery task and its source (merchant order or approved non-commerce request).
- Dispatch offer, acceptance, expiration, and reassignment.
- Pickup and handoff checkpoints.
- Delivery status event log.
- Proof of delivery and dispute record.
- Fee, payout, cancellation, and support policy where applicable.

Names are conceptual, not approved database table names.

## Assignment invariants

- A task can have at most one active accepted courier at a time.
- Accepting a task must be atomic and race-safe.
- Expired or revoked eligibility prevents new assignments.
- A courier cannot accept a task outside permitted service rules.
- Reassignment must preserve an auditable event history.
- Store or requester cannot forge courier identity or delivery completion.
- Existing merchant order state remains consistent with courier task state.

## Privacy and safety

- Reveal exact pickup/drop-off details only to authorized participants at the appropriate stage.
- Do not expose courier live location publicly.
- Minimize location retention and define retention/access policy.
- Protect phone numbers and customer addresses.
- Rate-limit task creation, acceptance, cancellation, and status updates.
- Define handling for unsafe items, prohibited goods, failed delivery, disputes, and emergencies.
- Do not claim insurance, verification, or regulatory compliance unless implemented and evidenced.

## Integration strategy

- Reuse existing merchant_orders and order tracking as the commerce transaction source of truth.
- Add a delivery assignment layer rather than replacing checkout or merchant order records.
- Keep merchant-managed delivery available during a staged transition.
- Define who pays the fee and who can change it before implementation.
- Keep COD collection and proof of handoff consistent with existing order completion rules.
- Treat non-commerce tasks as a separate product scope if approved; do not force them into commerce order tables.

## Tests required

- Two couriers race to accept one task.
- Courier outside service area.
- Ineligible, suspended, or revoked courier.
- Task cancellation before and after acceptance.
- Courier reassignment and event history.
- Wrong user attempts to read addresses or update status.
- Pickup and delivery proof validation.
- Dispute after delivery attempt.
- Merchant-managed delivery remains functional.
- Customer, merchant, courier, and support permissions are tested separately.

## Deliverables

Provide the user journey, lifecycle state machine, data model proposal, RPC/API contracts, RLS matrix, location privacy plan, failure and dispute handling, migration compatibility plan, and test matrix.

Do not create production schema, enable the capability, or change live delivery behavior without explicit approval.

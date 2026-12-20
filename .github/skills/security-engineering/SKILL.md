---
name: arownd-security-engineering
description: Threat-model and review Arownd mobile, API, Supabase, authentication, authorization, storage, and release configuration.
---

# Arownd Security Engineering

## Scope
Review mobile app, `artifacts/api-server/`, Supabase Auth/Postgres/RLS/RPCs/Storage/Edge Functions, CI workflows, EAS configuration, and third-party integration boundaries.

## Review method
1. Define assets, trust boundaries, attacker capabilities, entry points, and impact.
2. Trace identity from sign-in/session through client request, API/RPC, RLS or server authorization, and data returned.
3. Check object-level authorization (BOLA/IDOR), tenant/store ownership, account-country isolation, role assignment, and admin MFA.
4. Check SQL injection, unsafe dynamic SQL, SECURITY DEFINER search_path, public EXECUTE grants, overly broad RLS, views bypassing RLS, and missing UPDATE SELECT policies.
5. Check storage path ownership, MIME/size validation, signed/public URL assumptions, and upload/delete policies.
6. Check webhook authentication, replay/idempotency, rate limits, input validation, CORS, security headers, and error leakage.
7. Check client bundle and Git history for credentials. Never echo discovered secret values; report only file/variable name and remediation.
8. Check dependency lockfiles and CI permissions, untrusted PR execution, artifact handling, and release credentials.
9. Classify findings by exploitability and impact; provide exact evidence and a minimal remediation plan.
10. Re-test the precise authorization boundary after fixes, including unauthenticated, ordinary authenticated, wrong-owner, and authorized-owner cases.

## Existing live audit signals
A prior live Supabase issue scan returned warnings including:
- Three public/anon-executable SECURITY DEFINER RPCs.
- Forty-four authenticated-executable SECURITY DEFINER RPCs.
- Leaked-password protection disabled.
- Five RLS init-plan performance findings across `team_task_comments` and `team_tasks`.

These are triage signals, not proof of exploitable vulnerabilities. Inspect function bodies, grants, intended public access, ownership checks, and current live state before changing anything. Do not revoke privileges or alter auth settings wholesale.

## Arownd high-risk workflows
Prioritize checkout and order creation, merchant fulfillment and COD, order tracking, user/store profile visibility, media uploads, push webhooks, store team invitations, support/disputes, and account deletion.

## Guardrails
- Read-only audit first; no automatic hardening in production.
- Never weaken RLS to make a feature work.
- Never treat user-editable metadata as an authorization source.
- Never expose secrets, private profile data, tokens, or production records in reports.
- Security findings must include exact evidence, affected role/object, impact, confidence, and safe fix/test proposal.

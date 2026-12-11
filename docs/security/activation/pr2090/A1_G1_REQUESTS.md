# A1 and G1 decision requests — 10 December 2026

**Decision update:** the owner has now [approved G1-R implementation and
independent review only](owner-g1r-decision.json), using existing AI agents and
only APGI-cmy. **A1a is explicitly deferred.** The quoted requests below are
preserved as the reviewed proposal, not a request to approve G1-R again. Final
operational G1 authority, all access grants, merge and activation remain held.
The resulting [closed-only source candidate](G1R_IMPLEMENTATION.md) and
[remaining operational decisions](G1R_REMAINING_APPROVALS.md) distinguish what is
implemented from the still-unavailable release mechanism.

**Prepared requests only. No approval, registration, grant, key, deployment, merge
or activation is recorded by this document.** The latest owner instruction is to
use only `APGI-cmy`, with AI roles from the existing `.github/agents` system.
No independent human reviewer is available. `JohanRas788` is excluded from this
proposal; existing access has not been changed.

The reviewed implementation at `3cd19392aa1cb56067d1a813fa62f3522d390460`
requires a distinct native GitHub IAA and an owner-approved control PR authored
by another account. It remains unchanged and fails closed under the new choices.
The earlier G2 implementation approval remains valid for that reviewed candidate;
it does not approve the replacement described below.

## A1a — bounded App registration and installation

This separable request is concrete without a hosting selection. It is optional:
registration can wait until the assurance design is settled. Installation is a
real permission grant, even while no key exists and no service runs.

> I approve A1a: register the private GitHub App `APGI ISMS G2 Admission`, owned
> by APGI-cmy (user ID 253484265), installable only on that account, and install
> it for only APGI-cmy/maturion-isms (repository ID 1108482416). Grant Checks
> read/write; Actions, Pull requests, Contents and Issues read-only; automatic
> Metadata read-only; all other repository, account and organization permissions
> no access. Use https://github.com/APGI-cmy/maturion-isms as the informational
> homepage, disable webhooks, configure no OAuth callback/user authorization,
> and request no user access token. Do not generate or import a private key,
> configure a host, publish checks, add any bypass actor, change native rules,
> merge or activate. Record and independently verify the resulting App and
> installation IDs. Stop if the name is unavailable, the exact scope is unsupported,
> or registration/installation requires different access or spending. Keep ISMS
> public and billing and CodeQL unchanged.

The [exact scope profile](g2-implementation-profile.json) explains Contents/Issues
read. A1a is for the publisher only, not additional producer/reviewer Apps. No
existing connector, broad token or baseline bypass App may substitute for it.

## G1-R — authorize the replacement design, implementation and review

**Original G1 is not approvable with the supplied identities.** This request
authorizes preparation of its replacement, not formal authority or installation.
The [single-account design](SINGLE_ACCOUNT_ASSURANCE_DESIGN.md) specifies the
remaining proof obligations and the current implementation incompatibilities.

> I approve G1-R for design, implementation and independent review only: prepare
> a PR2090 assurance amendment using APGI-cmy as the only GitHub user and the
> existing CS2/Foreman/CodexAdvisor/IAA role system. Give independent AI assurance
> an authenticated runtime identity separate from the producer, and bind owner
> control decisions to the exact reviewed configuration without requiring the
> owner to approve their own PR. Evaluate the existing GitHub agent execution
> route first. Any necessary protected contract or canon change must follow its
> existing CodexAdvisor, independent IAA and owner approval route, with an exact
> proposed diff for review. Preserve three-tier governance, independent rejection
> authority, held custody, immutable PR/head/base/source binding, the supervised
> lifecycle and separate owner release decisions. Do not replace native review
> protection until the proposed enforcement and outage/rejection behavior are
> independently reviewed and later commissioned. No new account, App or token
> grant, key, host, paid resource, live gate change, merge, activation, privacy,
> billing or CodeQL change is authorized. Return the tested candidate and the
> exact final G1 and A2/A3/A4 requests; unknown runtime identity/isolation remains
> a blocking condition, not an assurance token.

This text does not appoint this chat as IAA or activate `.github/agents/active-cs2-agent.md`.
The owner assigned this chat the CS2 role for the preparation work; Johan retains
the expressly reserved owner decisions. A future CS1 designation requires its
actual role contract and authority mapping; it is not inferred from its name.
Independent coding review of this proposal is not formal IAA appointment or live
runtime-isolation proof.

## A1b — runtime, custody and keys: not ready for an execution approval

The owner identified the existing agents under `.github` as the intended system.
Reuse and inspect that system first; do not require another human account or
arbitrarily choose a new server. The contracts name roles but do not establish
the runtime's secret isolation, persistent publisher state or an HTTPS origin.
The current G2 host requires protected key custody, durable state and HTTPS;
those properties have not been demonstrated by the agent files or the existing
CS2 validation/controller workflows.

A1b must later name actual execution provider/job identities, existing capacity
and cost ceiling, publisher endpoint/audience or a reviewed replacement, frozen
build/source IDs, state/secret stores, ACLs, independent assurance signing custody,
operator and recovery/kill-switch procedure. No App key goes in an agent's context,
PR job, repository secret, synced checkout, chat, artifact or log. The existing
reviewed implementation cannot be deployed into an ephemeral agent job by merely
changing its configuration. If the chosen platform cannot meet the constraints
without new access or spend, return one bounded decision with the concrete options.

## A1c — read-only release inspection credential: held

After its actual protected storage and runtime are named, propose an APGI-cmy
fine-grained token for only repository 1108482416, expiring within seven days:
Metadata, Contents, Actions, Pull requests and Code scanning alerts **read-only**,
all other access none. The reviewed guard permits GET and one fixed GraphQL query.
Verify support for all endpoints, including native controls, before provisioning;
permission denial must block, without broad-token or write-permission fallback.
This is a separate credential from the publisher or assurance signer. A1a does
not authorize creating it. Token values are entered directly into the later
approved secret store and never supplied in chat.

## What access or decisions the owner still supplies

| Item | Required evidence or decision | Present state |
| --- | --- | --- |
| GitHub identity | Only APGI-cmy, ID 253484265 | Supplied; no other user requested |
| Role selection | Existing `.github/agents` system; this chat is CS2 for preparation | Supplied; no runtime activation inferred |
| App permissions | A1a above | Explicitly deferred by owner; not approved |
| Replacement assurance | G1-R above | Approved for implementation and independent review only; see direct decision |
| Agent execution and isolation | Existing invocation route, provider run/session IDs, token/secret boundaries and provenance | To establish technically; no second human reviewer requested |
| Owner security inspection | Reauthenticate directly in GitHub if needed to inspect installed-App grants and PAT/OAuth metadata | GitHub stopped at Confirm access; no credential requested in chat |
| Existing automation credential | Issuer/account, token type, scopes, selected repositories, expiry and consumers of MATURION_BOT_TOKEN; metadata only | Unknown; contracts share the secret name, not proven isolated identities |
| Native controls/deployment | Exact updated settings, deployment interlocks and owner-controlled custody changes | Separate later A2/A3/A4 decisions |

The four visible installed Apps (Codex Connector, Render, Supabase, Vercel) are an
installation-list observation only. Their full grant details remain unverified.
The Render connector has no selected workspace; none was selected on the owner's
behalf, and no service was created or repurposed.

## Remaining engineering and release blockers

1. The additive G1-R role/control verifier and closed-only inspector are implemented.
   Complete actual runtime enrollment and a separately reviewed native rejection/
   publisher/release adapter before operational authority. The old route's native
   User/CODEOWNERS/APPROVED checks remain intact; this candidate cannot bypass them.
2. Establish actual sandbox identity, isolation and publisher custody; finish the
   credential-authority inventory and prepare quarantine of unattended owner
   automation. A shared PAT name or separate prompt is not proof of independence.
3. Correct or separately resolve actual legacy workflow failures. The guard still
   blocks unresolved failed/cancelled/skipped/pending diagnostics. No waiver is
   made here; `update-liveness.yml` still contains an auto-merge path using
   MATURION_BOT_TOKEN, whose authority is unknown.
4. Independently review the final source and exact native enforcement payloads,
   then obtain A1b/A1c, final G1, A2 and A3 before any closed commissioning. Obtain
   hosted adversarial evidence and separate A4 decisions before any release.

PR2089 remains a separate held candidate. No conclusion here authorizes credential
retirement, PIT commissioning or making ISMS private. Public visibility, billing,
CodeQL settings and the existing live controls remain unchanged.

References checked 10 December 2026: GitHub's [App registration options](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/registering-a-github-app),
[CODEOWNERS eligibility](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners)
and [self-review restriction](https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/approving-a-pull-request-with-required-reviews).

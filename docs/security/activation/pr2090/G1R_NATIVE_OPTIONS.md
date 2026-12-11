# Native rejection and release options — investigation only

Checked 10 December 2026. This is a separate read-only investigation, not an
addition to the frozen closed-assessment implementation or a live setting change.
A1a remains deferred. No Copilot review was requested, App installed or paid
service started. PR2090's reviews endpoint returned an empty list in this refresh.

## Important distinction

The old G2 code explicitly requires a separate native User/CODEOWNERS identity.
That code cannot operate with APGI-cmy as its own IAA. This does **not** establish
that every possible GitHub AI approval mechanism is unavailable. Platform behavior
must be checked against current documentation and actual commissioned evidence.

GitHub's current [Copilot review guide](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/use-code-review)
describes optional approving reviews that can satisfy required approvals. It also
says review instructions/skills are read from the PR head. The generic
[required-review guide](https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/approving-a-pull-request-with-required-reviews)
still describes Copilot reviews as not counting. Because the pages differ, use
the specific configuration documentation and real provider tests; do not infer
that the feature is enabled, that a particular review counts, or that it implements
the canonical independent-assurance-agent role.

The [configuration guide](https://docs.github.com/en/copilot/how-tos/copilot-on-github/set-up-copilot/configure-code-review)
documents separate controls for approving reviews and counting them toward merge
requirements, with optional path restrictions. Those are live settings and have
not been inspected or changed here. Existing license/usage entitlement, exact
scope and actual review behavior require verification before any request.

## Finite options to test after separately approved access

| Option | Potential use | Proof gap before selection |
| --- | --- | --- |
| Existing Copilot native approvals | May provide an AI native approval without another human user | Actual availability/settings; immutable protected instructions and canonical IAA role binding; count/last-push/author semantics; genuine rejection/revocation/outage behavior |
| Separate assurance service App owned by APGI-cmy | Could submit native reviews under a service identity | Exact additional permissions beyond the deferred publisher proposal; no shared producer/publisher custody; actual native eligibility and rejection semantics, not assumed CODEOWNERS support |
| Owner-supervised protocol with fresh signed checkpoints | Could use the new evidence verifier as one building block | Changed independent-rejection and outage contract, real durable current-state provider, native hold and owner-window races; needs explicit prospective owner approval after design/review |

No option is selected or accepted. Enabling Copilot approvals would not make
head-controlled instructions trusted. An App's ability to POST a review would not
prove that its vote satisfies the native rule, nor that it has an independently
enforceable rejection. A local signed PASS does not supply either property.

## Required commissioning cases

Establish actual positive approval and native aggregate eligibility; rejection
after prior PASS on the **same head**; head/base and policy advance; last-pusher
and author exclusion; dismissal/reapproval; unchanged failed-CodeQL blocking;
provider/reviewer outage before and during an owner window; revoked/rotated signer;
lost notification and stale success; owner automation and concurrent merge/control
operations. Capture actual API identities, reviews/checks, exact native payloads,
timestamps and immutable evidence. No synthetic fixture is hosted acceptance.

Keep custody closed until one exact mechanism and its trust/liveness limits are
independently reviewed, approved and proved. The current G1-R implementation has
no release/window/publication capability, so none of these possible future options
can be activated through its configuration.

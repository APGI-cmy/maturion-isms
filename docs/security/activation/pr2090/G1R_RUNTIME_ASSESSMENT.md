# Existing AI runtime assessment — 10 December 2026

This is a read-only source/documentation assessment supporting G1-R. It does not
start an agent session, enroll an identity, expose a credential, select hosting,
register an App or activate a gate. The owner selected only APGI-cmy and existing
AI roles, and explicitly deferred A1a in [the G1-R decision](owner-g1r-decision.json).

## Existing repository route

The source baseline is `cd00c379ded1c1cf11a5580ad3ed56a14162a507`:

- `.github/agents` contains the existing CS2, Foreman, CodexAdvisor, independent
  assurance and builder contracts. The IAA canon requires a different non-producing
  agent instance with its own loaded governance. Reuse these identities and
  contracts; do not ask for another human or GitHub user.
- `active-cs2-agent.md` remains CONTRACT_READY / INACTIVE. That is the state of
  this successor contract, not a statement that every other repository agent is
  inactive. This chat's scoped CS2 assignment does not activate that contract.
- The inspected CS2, IAA and CodexAdvisor contracts reference MATURION_BOT_TOKEN.
  That is a declaration, not proof that live sessions receive the same credential
  or different isolated credentials. Values, issuer and grants were not read.
- `.github/workflows/copilot-setup-steps.yml` declares COMMENT_ONLY, Contents read
  and disabled pushing. It runs setup/preflight before agent execution. Its MCP
  bootstrap self-test is useful setup evidence; neither it nor those environment
  strings attest the selected role, the full subsequent agent session, semantic
  assurance or enforced key isolation.
- `.github/workflows/maturion-bot-writer.yml` is a separate token-bearing writer.
  Its declared bot name and successful checkout are not an independent IAA
  identity. It is not repurposed by G1-R.
- `.github/workflows/cs2-foreman-cycle.yml` validates supplied payloads, and the
  PIT controller exposes bounded safety evaluation. Neither is a general
  publisher host, an independent signing custodian or proof of release activation.
- `.github/scripts/formal-publisher-identity.cjs` authenticates protected workflow
  source through GitHub OIDC and binds repository/PR/head/base/run/attempt. Its
  existing audience does not attest which custom AI agent reviewed the work or
  whether producer/reviewer signing custody is separated. It remains unchanged.

## Provider documentation checked

GitHub documents cloud sandboxes and Actions-based agent sessions as different
execution choices. An existing custom-agent file can be used in that system; it
does not select or prove which execution environment a particular session used.
Setup steps apply to Actions sessions, not automatically to cloud sandboxes.
See [cloud sandboxes](https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/about-cloud-sandboxes)
and [the Actions setup environment](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/customize-the-agent-environment).

The [custom-agent reference](https://docs.github.com/en/copilot/reference/custom-agents-configuration)
describes role profiles and tool/MCP configuration. The inspected reference does
not establish a cryptographically signed claim binding a particular custom-agent
contract hash, independent session and private signing boundary to its verdict.
This is a missing verified integration contract, not a claim that no future or
separately supported provider mechanism could supply it.

GitHub Actions [OIDC](https://docs.github.com/en/actions/concepts/security/openid-connect)
provides signed workflow/job claims. Authenticating those claims is useful, but
the claims alone are not a statement that an independent IAA instance performed
semantic assurance. A protected runtime adapter must verify the actual producer
and reviewer invocation, loaded contract/canon, separate instance/credential
custody, complete provenance and exact candidate before attesting it.

GitHub's [Agents secret documentation](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/configure-secrets-and-variables)
also distinguishes agent-accessible secrets from other secret categories. Do not
infer actual secret access from a YAML variable name, or place signing keys in an
agent's text or ordinary environment to manufacture an authenticated role.

## Implementation consequence

The additive G1-R candidate verifies a protected owner-enrolled registry, signed
runtime-provider session statements, separate producer/IAA signatures and an
exact owner-custodied commissioning decision. Real provider enrollment and key
custody remain unprovisioned. Tests may use ephemeral cryptographic keys; those
fixtures cannot enroll real sessions or satisfy hosted acceptance.

The candidate is limited to read-only assessment of closed commissioning. No
successful local assessment publishes formal checks, opens owner custody, permits
merge, or replaces native independent rejection. The native rejection/outage
replacement remains a separate engineering and acceptance obligation. There is
no release mode or proof-shaped flag that enables it in this candidate.

Before any operational integration, establish actual provider invocation and
attestation support, protected public-key enrollment, producer/reviewer signing
custody, durable anti-replay/revocation state and native held-custody behavior.
No credentials or costs are authorized by this assessment. If the existing agent
execution route cannot attest the required properties, keep the typed hold and
return a concrete separately reviewed adapter/custody proposal.

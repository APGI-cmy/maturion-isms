# G1-N joint source freeze for independent review

2026-12-10, working source after committed QA/prebrief head
29cebabd2f952dbf29b2ebd37b3680e9ec34643c. Root owns all Git publication.
The non-producing Foreman independently recomputed these LF SHA256 values from
actual files after both producers completed. Source-only candidate, not live
acceptance, formal IAA token, merge or activation authorization.

| Path | LF SHA256 |
| --- | --- |
| .github/scripts/formal-g1n-evidence.cjs | 68ad41703522c1acdab20800538b6bcb15e6fbddddeaf519dc2bd5ff5524ed54 |
| .github/scripts/formal-g1n-controls.cjs | b3c8f725af0424d083958b77dc55d75858f1160121f659375dbf2d56bca8b237 |
| .github/scripts/formal-g1n-runtime.cjs | ba551db55845e2788f462445b02ee33be6903438ed8bf804fd321d7de598a8b4 |
| .github/scripts/formal-g1n-guard.cjs | 9ad7b9680813cbf85242759fd3e741fb42da3ec94a585bab355c0e8bde65b9f6 |
| .github/scripts/formal-g1n-host.cjs | f173c810ed84014bc8a313e9fbaaa8689aa21ced5ff082e6ed5a73dec2045739 |
| .github/scripts/formal-g1n-source.cjs | 71d733533276e4fdc4e5f2fcf747d0c952322bbc47c9b523b31ae23f773f585d |
| .github/formal-g1n-policy.json | 7cd7b9db20b9b73e2cfe890663b2e82bcaeffd2135b8012088144c586bd9b4eb |
| .github/workflows/merge-gate-interface.yml | cbe70181c56badc8ca79f1bbe4d7c007f262d3bd7f58ca8e2ad069559b20da95 |
| .github/workflows/agent-contract-audit.yml | 7b404f2f537a2d6b632d1afe6195fb7ea0e23459d41cd95de0dd578c220c29de |
| .github/workflows/agent-contract-format-gate.yml (unchanged) | 0635f1f33ad6b9a96278a971b82e92f7079e0d852a2e9c14f090b6a75bbfbfca |
| docs/security/activation/pr2090/G1N_IMPLEMENTATION.md | 1e8dc323ebe70b97a3bb5c3119aadf000bd2eee6b2271456ad3a86736631e78b |

Core producer's actual combined new suite: 111 PASS, zero failed/skipped/todo;
raw log SHA256 2f68c319f1a167ed564ab5d7ee86d3787150e49a08a3afec3f7cb85489c80320.
Both core files syntax/ESLint pass. Exact external core delta record:
g1n-core-implementation-20261210/acyclic-reference-correction/core-joint-correction-final.json,
SHA256 d86cc68f7b076f2dfd85fceaa45a23fc4b45f72e5d11cd56f2878c85f2701bd6.
Native producer's separate focused suite: 62 PASS, zero failed/skipped/todo;
all four native modules lint0. Native delta record:
g1n-qa-20261210/native-builder-transition-handoff.json,
SHA256 9af7d746fd501dc4ef516f95f271abcab061b2ca4557fb9f705b4d734e862c3d.

Preserve all earlier RED logs, fixture corrections and prior source freezes.
Root still runs the complete old+new suite, lint, genuine legacy CLI tests after
the null selector is actually in candidate HEAD, exact-scope review and CI/CodeQL.
Two separate non-producing source/integration reviews follow this freeze; any
findings go back to eligible producers and receive independent delta review.

Actual credential inventory, isolation, deployment image, App grants, live native
ordering/outage and hosted commissioning remain distinct held obligations.
No real keys, hosts, settings, billing, CodeQL configuration, privacy, merge or
activation changed through this engineering candidate. A1a remains deferred.

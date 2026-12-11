# G1-N corrected joint source freeze

2026-12-10, working source after HEAD
fddfb445cddda56282967e0695dfc2f1aca68c11. This preserves the original joint freeze
and supersedes only these changed paths. Foreman independently recomputed actual
LF SHA256 after QA and both producers completed. Root owns Git.

| Path | LF SHA256 |
| --- | --- |
| .github/scripts/formal-g1n-evidence.cjs | c998631bb268abdcb5031899851527971ed1c465a393cee8757a995fa8723f72 |
| .github/scripts/formal-g1n-runtime.cjs | 3175d9b8a50fc83ee95ee9679bc0c0249d511844b877ac0921cdb10c74446bdc |
| .github/scripts/formal-g1n-guard.cjs | 4bc33bbfdaa813e20718fd4e74407577530dc61d264f16c59360a1d038a06f89 |
| .github/scripts/formal-g1n-host.cjs | fae2ec0a0e32faf77fe6f8a523417eb2d38261f065fefb0ebe64d6a09cafd7d9 |
| .github/scripts/formal-g1n-regressions.test.cjs | 119098798bb7fc818b71451fa9ade6496faf8f59cb729424dbee8350feeac50b |
| docs/security/activation/pr2090/G1N_IMPLEMENTATION.md | 6df57abe6331f904853d7133ac3619896370ff3373c7b0258ea7902beb645244 |

Controls remains b3c8f725af0424d083958b77dc55d75858f1160121f659375dbf2d56bca8b237;
source router remains 71d733533276e4fdc4e5f2fcf747d0c952322bbc47c9b523b31ae23f773f585d.
Selector/workflows remain the original joint freeze. No old111 assertions changed.

Independent findings and initial raw failures remain preserved. The new regression
file first recorded8 real failures plus1 whole-second UTC compatibility pass.
Later dummy-key access instrumentation was verified after the host patch and is
honestly recorded as post-fix strengthening, not invented RED chronology.

Actual combined new suite:120 PASS, zero failed/skipped/todo, log SHA256
54d061d3d5c756f7269072c0d2e0e4dc384f81966a12b6fa0ee183d6ea1c70d6.
Native four-file syntax/ESLint pass; core49 focused+2 signed deadline probes pass.
Core delta report SHA256 bd43b9c32d08dd69a296290d48bf8ea7d477823bc46babf6cc71760897a6799f;
native delta report SHA256 e62e577ddac44dee8ddf614ca7cbebe4b128ec84c7a43b2f6e58c4e59714ed4e;
QA key-boundary report SHA256 5484d4e5c6392ca421d6b6db1f88e01ddaa15f4339371c882d729faad2d6368e.

Root full823/lint/postcommit applicability and two final non-producing independent
reviews remain pending. No source or settings change is authorized by a review
result alone; actual grants, custody, native visibility, hosted commissioning,
merge and activation remain separate held obligations. A1a stays deferred.

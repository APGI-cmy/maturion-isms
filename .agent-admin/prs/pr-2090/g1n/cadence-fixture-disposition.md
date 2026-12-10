# Cadence QA clock and expiry disposition

The original frozen18-case QA and first producer17/18 result are retained.
Case3 incorrectly described a60-second commissioning control although the default
signed fixture grants600000ms. Moving only Node Date also left the simulated
authenticated HTTP Date and App JWT server clock stale. This was a QA premise
error, not evidence that production accepted an expired60-second control.

Root accepted the QA-owned correction before rerun. Only case3 now signs a
genuine60-second control and advances both clocks coherently. It keeps the
negative-check assertion, additionally requires the actual failure PATCH on the
same single check, health HELD and real guard refusal. Additive
advanceServerClock affects only opt-in HTTP/JWT/provider-checkpoint time; original
semantic/registry/inventory/provenance/control/verdict evidence is not refreshed.
The original122 assertions and default fixture behavior are preserved.

Corrected LF SHA256: cadence test
7e3db3ee4d74e7cd464b97b2fda2e62bcb9ae1cf871d20c01739e48b1f50859a;
fixture3085482539a84c34798433bc675539aaa1f92e7aafc66b0f02b529e8fb9ab3e9.
18/18 corrected-clock and140/140 combined cases pass with no skips/todos.
Raw logs respectively2726e8a9f1d30a464db24d88dd4e4fc93ebf1cb247894c742db8402a055f0602
and d505c838b76935e7832d581bf95c515e7462110c47c2900050b307fa8f6849ea.
The private qa-cadence-clock-correction-handoff.json records exact chronology.
This post-implementation fixture correction is not claimed as a new source RED.
No production clock check, signature or authority requirement was weakened.

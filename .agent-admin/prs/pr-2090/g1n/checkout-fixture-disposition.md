# Protected checkout fixture correction

Root's finite disposition, 2026-12-10: preserve the frozen architecture's actual
protected checkout validation in both the default exported routeSource and CLI.
Do not weaken the function to make a fake SOURCE SHA match an unrelated workspace.

QA owns the correction: a test-only sourceFactory accepts selector bytes and
creates a real temporary Git commit before subject/signature derivation. The
protected selector omits core.sourceSha, so this has no self-hash cycle. The
fixture derives source from that real commit, maps immutable source reads to it,
and signs the resulting detached packet using only in-memory ephemeral keys.
Collector and registry metadata remain separately captured immutable records.
The actual workspace HEAD must match the authenticated protected source; no
mocked git rev-parse or caller success flag stands in for checkout validation.

Temporary Git fixtures remain under Codex-Work, without dependency links or
symlinks. Preserve original RED logs and record the exact additive correction
and new hashes honestly. This narrows fixture correctness under the existing
approved architecture; it changes no runtime authority or operational approval.

# QA temporary-directory portability correction

Root confirmed a static platform defect before draft publication: the new G1N
QA fixture/tests use a Windows drive-letter Codex-Work path. Node path.posix
regards it as relative, resolving it beneath the Ubuntu checkout. The correctly
restrictive production externalPath then refuses Git-contained journals/inputs.
This is a static platform model, not a locally executed Linux test result.

Root appointed this narrow QA setup correction within the owner's authorized
engineering scope. Existing QA-builder must
read its contract first and may edit only formal-g1n-fixture.cjs and new
formal-g1n*.test.cjs temporary-directory declarations/imports. Production six
modules, schemas, guard, host, selector, workflows and security checks are frozen.
Do not relax Git/OneDrive/symlink restrictions to make tests pass.

Export one shared QA_ROOT from the fixture. On win32 preserve the existing exact
external Codex-Work location under
C:/Users/Johan/Codex-Work/ISMS-Free-Checks-20261203/pit-gates-20261209/g1n-qa-20261210.
On other platforms use path.join(os.tmpdir(), 'apgi-pr2090-g1n-qa'). Use Node's
built-in os/path only; no dependencies, links, private-key files or real providers.
Replace every new G1N test/fixture directory literal with that shared root,
including real source Git, legacy event, state, host/public-input and cadence
fixtures. Preserve source scripts, all140 assertions and corrected clock semantics.

Retain current frozen QA hashes/source copies, root static model and all earlier
RED/GREEN/probe evidence. Record the exact path-only diff, syntax/lint and Windows
140-case/full-suite validation as actually run; independently verify source hashes
are unchanged. Do not claim native Linux validation from path.posix. Root will
publish the draft and verify the actual Ubuntu CI after this correction; publication
remains held until local correction/revalidation. No merge or activation follows.

Root owns Git and will wake the existing QA-builder after Foreman frees its slot.
Both independent reviewers can finish source review in parallel; their final
test applicability must bind the corrected QA/fixture hashes afterward. Public,
billing, CodeQL configuration, access/grants, runtime custody and A1a deferral
remain unchanged. No production or approval authority is added by portability.

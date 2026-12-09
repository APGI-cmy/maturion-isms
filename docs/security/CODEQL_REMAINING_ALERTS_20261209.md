# Remaining ISMS CodeQL alerts - 9 December 2026

Producer correction candidate for PR2089. Baseline `00f8a0ec1406b1e668d698844f79f6290ad326a9`.
The owner requested source fixes for the 11 remaining alerts and separate independent
review. ISMS remains public; billing, CodeQL workflow/configuration, required rules,
production credentials and deployments are unchanged. No merge or formal release
approval is represented by this candidate.

| Alert | Correction |
| --- | --- |
| 20 | PIT shell style policy inspects real attributes with html5lib's browser-compatible HTML5 parser instead of removing script blocks with a regex. Cases cover uppercase/unquoted styles, malformed script/style endings and comments. The declared QA dependency is installed separately in preview CI. |
| 17 | Photo previews decode supported image data to pixels and encode a new PNG. The original upload file is retained. FR-015 JPEG/PNG/WebP and 50 MiB limits are enforced; failed or stale selections cannot publish a file. Older browsers use a literal allowlisted raster MIME and base64-encoded bytes in an image decoder before the same canvas step. Camera preview is also canvas-generated. |
| 12, 11, 10, 9 | The corrected legacy QA/sync/relink/requeue HTTP error paths retain controlled status/error codes and generic messages. Unexpected messages, driver details and stacks are omitted from these responses, including per-document relink and processing-trigger errors; diagnostic logging remains server-side. This does not assert universal redaction of stored background-job records. |
| 8, 7 | Slide/note extraction reads the XML text capture directly instead of deleting markup tokens. Encoded XML entities retain the prior extraction representation; this is text extraction, not an HTML sanitizer. |
| 6, 3 | Removed the destructive pseudo-sanitizer. The renamed normalizePromptText preserves plain text for prompts, embeddings, retrieval and history instead of deleting/recombining markup or URL fragments. Existing React text rendering and DOMPurify rendering boundaries provide HTML protection. This function is not an HTML sanitizer or URL validator. |
| 4 | Suspicious-script detection checks the opening tag independently of closing-tag spelling. Actual HTML rendering remains protected by the existing DOMPurify allowlist. |

The Node security group passes 146 cases and the PIT policy group passes 18 cases
locally. Ten new Node behavior cases failed before source correction; four Python
cases reproduced the original policy failures. Test-harness setup failures are kept
separately in private evidence. Additional checks preserve error statuses, successful
QA listing, per-file redaction, file-size limits and asynchronous photo selection.

A local Edge harness ran the production photo helper against genuine browser-generated
PNG/JPEG/WebP files and corrupted/active-format fixtures: 24 cases passed across
native decoding, a missing bitmap API, and a rejected bitmap decode. It
checked image dimensions, transparent pixels, downscaling and unchanged original
file metadata. It used synthetic files only; no camera, account, upload service or
external provider was exercised. MAT type checking and the Vite build passed, with
build output outside the source checkout/OneDrive.

Independent coding review found and prompted correction of HTMLParser's malformed
end-tag mismatch, accidental HTML encoding of plain prompt data, and compatibility
with browsers lacking createImageBitmap. A subsequent recheck caught a stale unused
named import after the utility rename; it was removed and a module-export binding
regression check added. Reviewers are rechecking the corrected
candidate. A separate error-path review passed 47 offline handler comparison probes.
It recorded two unchanged follow-ups outside these alert fixes: relink can mark a
resolved SDK error as processing-triggered, and sync background-job diagnostics can
still be persisted/displayed. Existing camera-stream lifecycle limitations also
remain outside the file-preview correction; no physical camera acceptance is claimed.

Final verification is hosted CodeQL and independent recheck on the corrected commit.
Confirm each alert instance is fixed on
`refs/pull/2089/merge`; default-branch alerts may remain open until an approved merge.
No alert is dismissed as a substitute for these source corrections and no CodeQL
rule/configuration is disabled. Broader pre-existing product, credential and formal
governance holds remain outside this batch.

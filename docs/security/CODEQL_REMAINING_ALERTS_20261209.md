# Remaining ISMS CodeQL alerts - 9 December 2026

Producer correction candidate for PR2089. Baseline `00f8a0ec1406b1e668d698844f79f6290ad326a9`.
The owner requested source fixes for the 11 remaining alerts and separate independent
review. ISMS remains public; billing, CodeQL workflow/configuration, required rules,
production credentials and deployments are unchanged. No merge or formal release
approval is represented by this candidate.

| Alert | Correction |
| --- | --- |
| 20 | PIT shell style policy now inspects real HTML attributes with HTMLParser; it no longer removes script blocks using a tag-filter regex. Uppercase/unquoted styles and whitespace in script end tags are covered. |
| 17 | Photo previews decode supported image data to pixels and encode a new PNG; uploaded file bytes/names never become a DOM URL. The original upload file is retained. FR-015 JPEG/PNG/WebP and 50 MiB limits are enforced; decoding errors and stale/unmounted selections cannot publish a file. Camera preview is also canvas-generated. |
| 12, 11, 10, 9 | Legacy QA/sync/relink/requeue responses retain controlled status/error codes and generic messages. Unexpected messages, driver details and stacks stay in server logs, including per-document relink and processing-trigger errors. |
| 8, 7 | Slide/note extraction reads the XML text capture directly instead of deleting markup tokens. Encoded XML entities retain the prior extraction representation; this is text extraction, not an HTML sanitizer. |
| 6, 3 | Chat input is escaped for HTML text in one character pass. It no longer deletes/recombines keyword or URL fragments. The only caller uses this value as prompt text; it is not a URL validator and must never authorise URL/attribute navigation. |
| 4 | Suspicious-script detection checks the opening tag independently of closing-tag spelling. Actual HTML rendering remains protected by the existing DOMPurify allowlist. |

The Node security group passes 144 cases and the PIT policy group passes 13 cases
locally. Ten new Node behavior cases failed before source correction; four Python
cases reproduced the original policy failures. Test-harness setup failures are kept
separately in private evidence. Additional checks preserve error statuses, successful
QA listing, per-file redaction, file-size limits and asynchronous photo selection.

A local Edge harness ran the production photo helper against genuine browser-generated
PNG/JPEG/WebP files and corrupted/active-format fixtures: eight cases passed. It
checked image dimensions, transparent pixels, downscaling and unchanged original
file metadata. It used synthetic files only; no camera, account, upload service or
external provider was exercised. MAT type checking and the Vite build passed, with
build output outside the source checkout/OneDrive.

The next verification is hosted CodeQL on this candidate and separate independent
coding reviews of the exact commit. Confirm each alert instance is fixed on
`refs/pull/2089/merge`; default-branch alerts may remain open until an approved merge.
No alert is dismissed as a substitute for these source corrections and no CodeQL
rule/configuration is disabled. Broader pre-existing product, credential and formal
governance holds remain outside this batch.

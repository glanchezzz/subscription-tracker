# Local release architecture

The core local implementation is complete. Browser visual/end-to-end verification and public hosting remain explicitly deferred; the automated checks below do not claim either.

## Data and boundaries

`domain.js` validates a projected record shape and caps a ledger at 500 distinct IDs. Prices are safe integer cents; supported currencies are USD/EUR/UYU and never converted or combined. Monthly/yearly recurrence recomputes each occurrence from the original anchor, so short-month clamping does not drift later dates. UTC is used for calendar arithmetic; today's display date uses the browser's local calendar.

`store.js` owns the versioned localStorage key. A full-ledger validation and stale snapshot check precede one write. UI memory changes only after that write succeeds. Storage is browser/origin-specific and localStorage cannot atomically lock competing writers: use one editing tab.

Recovery rereads saved data while preserving caller-owned form fields. An edit retains its original source; after reloading, a changed or deleted source must be reopened rather than overwritten. Corrupt storage blocks saving and structured exports. A verbatim original-text download is available when the browser still permits reading the key. This does not repair or replace the original data. Browser-policy access denial may prevent recovery entirely.

`backup.js` validates a versioned JSON file and the complete merged ledger, with a 1 MiB cap. Existing IDs win; preview counts identify added, skipped and conflicting IDs. Successful import persists once and retains the editor draft. Files never execute code.

## Views and reports

`view.js` filters/sorts validated copies without changing stored order. `reports.js` computes separate currency budgets and CSV data; `forecast.js` counts every scheduled charge in an inclusive window of at most 366 days. The budget's next-charge summary counts only one next renewal per service; the date-range forecast counts all occurrences. Annual monthly equivalents are estimates, while forecast totals use exact per-cycle cents.

The forecast table renders at most 50 rows; its totals and CSV export cover all rows. CSV cells are quoted, embedded quotes escaped, and formula-like names prefixed with an apostrophe. All structured exports check the saved snapshot to avoid silently exporting an outdated view. Downloaded files may contain private names/prices.

The UI creates dynamic text through textContent. No bank links, provider cancellation, charges, accounts, external fonts, analytics or API calls are included. The dependency-free development server binds to loopback and serves allowed assets only.

## Verification and release scope

Node tests cover arithmetic/date boundaries, immutable records, quota/corrupt/stale storage, recovery, imports, reports, CSV safety and HTTP file boundaries. The fictional demo fixture and lifecycle tests exercise import, reload, edit, pause, remove, forecast, export and restoration using in-memory storage. See WALKTHROUGH.md for reproducible manual steps.

Browser visual checks and browser-level regression automation remain deferred after the native preview was stopped. No screenshots or user-browser test results are claimed. Future work should address an observed need or that verification gap, rather than adding features indefinitely to reach a commit count.

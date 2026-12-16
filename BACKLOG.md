# Subscription Ledger release scope

## Delivered core local implementation

- [x] Exact cents and separate supported currencies.
- [x] Monthly/yearly anchor-preserving date arithmetic with leap/month-end boundaries.
- [x] Add/edit/pause/remove with draft protection and guarded atomic persistence.
- [x] Stale/corrupt/quota safeguards, explicit reload, preserved edit drafts and original-text recovery.
- [x] Paper/green responsive register, semantic forms/dialogs and name/status/renewal filters.
- [x] Renewal/name sorting without changing saved order; hidden-save feedback.
- [x] Validated versioned JSON backup/merge with conflict preview and existing-ID protection.
- [x] Monthly equivalents and next-charge summaries with currencies separate.
- [x] Complete inclusive date-range forecast, bounded preview and full charge CSV export.
- [x] Spreadsheet-safe CSV quoting and freshness checks for structured exports.
- [x] Fictional demo fixture, lifecycle tests, walkthrough, privacy/setup and architecture documentation.

## Deferred boundaries

- Browser visual/end-to-end verification remains pending; no UI test results are claimed.
- No public hosting, accounts, payments, bank links, provider cancellation or automatic notifications.
- localStorage stale checks are optimistic, not a simultaneous-writer lock. Prefer one editing tab.
- Forecasts assume prices/status remain as saved; they do not predict provider changes or settlement dates.

Core implementation is complete; advance the approved portfolio queue. Do not manufacture more features or commits. Reopen this project for an observed defect, requested feature or the explicit browser-verification gap. Preserve Ruby/Le Wagon and global settings.

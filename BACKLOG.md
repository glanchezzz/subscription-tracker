# Subscription Ledger backlog

## Delivered

- [x] Exact integer-cent prices and independent currency groups.
- [x] Anchor-preserving monthly/yearly recurrence with leap/month-end tests.
- [x] Local add/edit/pause/remove workflows and draft protection.
- [x] Full-ledger validation, atomic persistence and stale/corrupt storage safeguards.
- [x] Distinct paper/green register layout, responsive table and accessible form/dialog.
- [x] Search/status/renewal filters, next-charge summaries and safe CSV export.

## Next meaningful batches

- [x] Versioned JSON backup with validated merge, conflict preview and guarded persistence.
- [x] Sort renewal review by due date/name without mutating saved order; announce when filters hide a saved entry.
- [x] Inclusive date-range forecast counts every scheduled charge, distinct from next-charge review; bounded table and complete per-currency totals.
- Reproducible lifecycle fixtures and browser visual/end-to-end verification when appropriate.
- Final setup/privacy/architecture review and local completion decision. Do not add features indefinitely to meet a calendar or commit count.

## Boundaries

No bank links, provider cancellation, payments, accounts, automatic notifications or hosting purchases. Preserve global Ruby/Le Wagon/system settings. Current data is browser-local; no sync is claimed.

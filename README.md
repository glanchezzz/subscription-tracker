# Subscription Ledger

A browser-local register for recurring expenses, with a cream paper/green ledger layout. Track subscriptions, their next renewal, and an estimated monthly footprint without connecting a bank or payment provider.

## Run

Node 20+ is required. No packages or global installation needed.

```sh
npm start
# Open http://127.0.0.1:3113
npm test
```

The development server listens only on loopback and serves an explicit set of app assets. It does not expose repository metadata, logs or arbitrary files. Browser modules require an HTTP origin; use this server instead of opening the HTML file directly.

## Working features

- Add, edit, pause and remove subscriptions with validated prices, currencies and billing anchors.
- Prices are integer cents; USD, EUR and UYU remain separate. Monthly and yearly cycles preserve the original anchor: January 31 clamps in February then returns to March 31; February 29 annual renewals return in leap years.
- Search names without accent/case differences, filter active/paused records, and see next renewals within seven or thirty days. Entries default to next renewal first (paused last), with a name-order option. Sorting changes the view, never stored order. After saving, the app tells you when current filters hide the entry.
- Review monthly equivalents by currency. Annual prices are divided over twelve months, rounded once per currency; these are estimates, not upcoming bills.
- The thirty-day summary includes **only the next scheduled charge per active service**, not every possible charge in that interval. A short month can contain two monthly charges; this summary is not a complete cash-flow forecast. Use **Plan a date range** for every scheduled charge.
- Export every saved record to CSV regardless of current filters. Formula-like names are prefixed with an apostrophe for spreadsheet safety. CSV is an export; use the JSON backup for a restorable copy.

## Date-range forecast

Choose an inclusive range of up to 366 days. The forecast counts every monthly/yearly occurrence from the original billing anchor, so February 1 and March 1 both count when a 30-day range contains both dates. Paused subscriptions are excluded; future anchors do not create earlier charges. Totals are exact cents, kept separate by currency. The table shows at most 50 charges for readability; totals include all occurrences. **Export every forecast charge (CSV)** downloads the entire selected range, with one row per date/service and separate amount/currency fields. Review the range after changing its dates before exporting. Formula-like service names are neutralized for spreadsheets. This assumes stored prices and statuses remain unchanged, and does not predict provider price changes or actual bank settlement dates.

## Restorable backups

Download a versioned JSON backup before changing browser, origin or computer. The file includes the entire saved ledger, regardless of visible filters. Import validates the whole file (up to 1 MiB and 500 records), previews new/skipped/conflicting IDs, and merges in one guarded write only after confirmation. Existing IDs always win, including conflicting versions; equal names with different IDs remain separate subscriptions. Failed imports preserve saved data and editor drafts. JSON files may contain private service names and prices: keep downloaded copies private.

## Local data and limits

Entries stay in localStorage under `subscriptionLedger.v1`. Storage belongs to your browser and exact origin (scheme, hostname, port). Changing browser, computer or port does not move data; clearing site data removes it. Export before clearing anything. No account, API requests, analytics or external fonts are used.

Saving validates the full ledger and performs one write before updating the displayed records. Invalid, blocked or full storage does not silently replace saved data. Malformed data makes the ledger read-only. A stale snapshot check rejects writes from an outdated tab; keep one editing tab because localStorage offers no atomic compare-and-write lock. Use **Reload saved entries** after a conflict: it rereads stored records without clearing editor fields. A changed/deleted edit source cannot be overwritten by an old draft; copy the draft and cancel before reopening the current entry. If saved data is corrupt, **Download original saved text** preserves a verbatim recovery copy without changing storage. Saving stays blocked until repaired data is reloaded; storage blocked by browser policy may prevent even raw recovery. Editing another entry asks before replacing a draft.

The ledger supports 500 subscriptions, names up to 120 characters, billing anchors from 1900 through 2199, and prices from zero to 1,000,000.00 per cycle. Entries may share a service name but IDs must be unique. Pausing/removing a record changes this register only: it never cancels a provider subscription or changes a payment.

## Example walkthrough

1. Add “Practice music” at USD 9.99 monthly with anchor 2026-01-31. Its next renewal follows the original day, clamped when necessary.
2. Add “Practice reading” at EUR 60 yearly. The monthly-equivalent EUR row shows EUR 5; no conversion into USD occurs.
3. Pause the reading record: it remains in the table but disappears from active totals and renewal-horizon filters.
4. Edit the music price, cancel an edit, search its name and export the full ledger. Downloaded CSV can include private names: store it appropriately.

## Validation and local release

Dependency-free tests cover exact cents, invalid dates, month ends/leap years, boundary years, immutable CRUD persistence, blocked/corrupt/quota/stale storage, currency-separated reports, CSV quoting/formula handling, and HTTP server boundaries. No Ruby/Le Wagon or global configuration changes are required.

The core local implementation is complete. Try the fictional [demo backup](docs/demo-backup.json) with the [walkthrough](docs/WALKTHROUGH.md); lifecycle tests exercise the same fixture entirely in memory. Read [architecture and release boundaries](docs/ARCHITECTURE.md) for storage, date math and privacy decisions. Browser visual/end-to-end verification remains explicitly deferred; no user browser was controlled for this release. See [BACKLOG.md](BACKLOG.md) for deferred work.

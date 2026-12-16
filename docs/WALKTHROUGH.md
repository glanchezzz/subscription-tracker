# A small ledger walkthrough

Use a fresh browser profile or a separate test browser storage context. The app stores data in this browser and origin; do not clear personal browser data for this exercise. Download a JSON backup of an existing ledger before experimenting.

1. Start the app using the README instructions. Import `docs/demo-backup.json`. Its four services are fictional, with no real accounts or charges. Review the import preview and confirm it. Importing this same file again should report four skipped IDs and add nothing.
2. Review USD, EUR, and UYU separately. No exchange rates or combined currency total are implied. Search for Paper Cloud; try active and paused filters, renewal windows, and the available sort options. Clear filters to see all four entries.
3. In the charge planner, choose **2027-02-01 through 2027-03-31**, inclusive. Expect Paper Cloud on February 28 and March 31 (USD 9.98 total); Language Garden on February 28 (EUR 84.00); and Local Library Club on February 15 and March 15 (UYU 700.00 total). Quiet Radio is paused and contributes no charges. The January 31 and February 29 anchors remain unchanged.
4. Edit Paper Cloud and pause it without changing its USD 4.99 price or January 31 anchor. Save, reload, and verify the values remain. Repeat the historical forecast: its USD charges should disappear. Reactivate it to restore those charges. Try cancelling an edit; the saved amount must remain unchanged.
5. Export the ledger CSV and review its currency, amount, and status columns. CSV is a report; use a JSON backup for restoration. Download a fresh JSON backup after your edits.
6. In a second fresh browser profile or isolated test storage context, import that fresh backup. Compare names, integer-cent prices, currencies, billing anchors, and statuses. Repeat the historical forecast and compare the charge dates. Re-import the backup and verify that no duplicate entries are added. Existing IDs are preserved rather than overwritten; review conflict counts when importing an older copy over edited entries.

These are manual verification steps, not a record of browser test results. Browser visual and end-to-end verification remain deferred. Automated lifecycle tests use only in-memory storage and never read or clear your browser ledger. This app does not charge money or cancel provider subscriptions.

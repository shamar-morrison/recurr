# Subscription CSV import and restore

**Contract:** choose a file, inspect rows and warnings in the current account, select records and confirm. Restore adds subscriptions; it never deletes or overwrites existing records. Premium export stays premium. Restore is available to all signed-in users, subject to the normal non-archived subscription limit. Settings, purchases, service artwork and budgets are outside this format.

1. **Backup export.** Keep the existing CSV report columns in order. Make new exports self-describing, with exact instants, unambiguous local calendar dates, status, original term and billing history. Include archived documents only through a dedicated backup read.
2. **Parse.** Bound file/row/field sizes, parse quoted CSV records (including multiline notes), and distinguish corrupt files from invalid individual rows. Read versioned backups, older reports and the template below. Don't infer an ambiguous date order or silently discard history.
3. **Preview.** Classify new, identical, conflicting, invalid and possible duplicate rows. Collapse identical IDs; block contradictory IDs. Confirm possible duplicates explicitly. Show category mappings, warnings and available slots before any write.
4. **Restore.** Confirm the same account, refresh destination records including pending writes and archives, and use create-only durable writes with repeatable identity. On interruption, select the same file again; committed rows are skipped. Restore eligible reminders only after the owning record exists. Report scheduling failures separately. Confirmation needs a verified destination; file inspection does not.
5. **UI and verification.** Open the importer on demand from Settings. Use the installed Expo file system picker on native devices. Exercise round trips, duplicates/retries, failure paths, month-end/leap-day, midnight reminders, paused/trial/cancelled subscriptions and capacity. Run the full Jest suite after each phase. Device checks: pick a local and cloud-provider file, cancel the picker, preview offline, restore, interrupt/retry, deny reminder permission and re-import.

## Spreadsheet template

Backups with manual payment decisions use version 3 and a `Payment Logs` column (including `{}` for subscriptions without logs). Older apps will flag version 3 as unsupported. A version 2 or legacy export has no logged payments. Conflicting logs on an existing subscription are reported, never merged or replaced.

```csv
Service Name,Category,Amount,Currency,Billing Cycle,Billing Day,Start Date,Notes
Music plan,Music,9.99,USD,Monthly,31,2024-01-31,"Family plan, billed monthly"
```

Use comma-delimited UTF-8 and a decimal point. Supply an explicit Start Date for spreadsheet records. Supported cycles are Weekly, Bi-weekly, Monthly, Quarterly, Semiannual, Yearly and One-Time. Dates without a time represent calendar days. Use ISO dates in new spreadsheets. Legacy exports cannot prove paused status, pre-cancellation terms or inactive intervals. Unknown history is a warning, not a promise of exact recovery.

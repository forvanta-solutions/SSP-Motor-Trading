# Implementation roadmap

Eight milestones and 24 phases, matching diagram 30. Phase titles and deliverables below are proposed decomposition of the approved milestone ranges; no phase is complete merely because documentation exists. Each phase uses small feature branches and atomic commits. Gate: relevant tests, lint/typecheck/build, permission checks, migration review where applicable, and progress update.

| Phase | Deliverable | Acceptance criteria |
|---:|---|---|
| 1 | Preserve legacy references and initialize fresh Nuxt | record the legacy repository and reusable references, pin versions and commit the lockfile, verify clean install, dev startup, and local Workers output |
| 2 | UI and shared tooling | Nuxt UI/Tailwind/Geist, responsive layouts, lint/typecheck/test scripts |
| 3 | D1/R2 foundations | isolated bindings, Drizzle migrations, private/public file access, guarded write proof |
| 4 | Authentication and accounts | invitations, reset, TOTP, fixed sessions, unique users/CEO constraint |
| 5 | Authorization and common services | role/field guards, audit, validation, references, money/time, error handling; concurrency tests |
| 6 | Inventory and prices | vehicle fields/photos, price approval/history, status/publication, no costs |
| 7 | Customers and internal engagement | unique identity, private ID, notes, enquiry inbox, archive restrictions |
| 8 | Reservations | atomic allocation, expiry/reminders, conversion at latest price |
| 9 | Imports | stock/customer branches, agreement/advance guard, BL/shipping/clearance, flexible down timing, cancellation/tracking model |
| 10 | Quotations | approved dynamic variants, expiry/acceptance/revision, no allocation |
| 11 | Sales and invoices | draft allocation/expiry, Manager approval, signed agreement, invoice revisions, linked import transfer |
| 12 | Payments/refunds | stage targets, multi-installments, mixed payers, verification, transfer deduplication, refund/correction, manual statement |
| 13 | Handovers | checklist, review/CEO approval, atomic full settlement guard, linked import completion |
| 14 | Commissions and customer PDF completion | historical bracket policy, earned/payout/recovery, all six document variants and permissions |
| 15 | Public website shell | premium light English pages and consent; home hero/approach CMS removed by owner decision |
| 16 | Public vehicle catalogue | 12/page, filters, correct labels, no private inventory or video |
| 17 | Public engagement | enquiry, appointments, test-drive/import requests, Turnstile/rate limiting, confirmation email |
| 18 | Public import tracking and content | reference+phone sanitized milestones, disable at completion, FAQ/testimonials; privacy/terms CMS removed by owner decision |
| 19 | Five dashboards | authorized metrics, period comparisons, drill-down and operational tables; no reports |
| 20 | Notifications and scheduled tasks | persistent 90-day notifications, 60s poll, expiry jobs, delivery status/retries, no excluded events |
| 21 | Infrastructure and deployment | local/staging/prod separation, CI, manual deploy/migration and rollback process |
| 22 | Backup/recovery | daily 03:00 SL backups, retention, encrypted offline copy, isolated restore drill |
| 23 | System validation | 80% business logic coverage target, dataset/concurrency, security, recovery, browser and role acceptance tests |
| 24 | Pilot and launch | training, limited pilot, CEO/operator approval, production smoke tests, first two weeks daily review |

## Milestones

Official branding and updated customer PDF specimens are due in the relevant development phases and are not Phase 1 acceptance criteria.

1. Foundation (1–5): no business module until shared guard and persistence foundations verified.
2. Core operations (6–9): inventory/customer/allocation prerequisites. Import advance verification requires a minimal tested payment service and import agreement capability during phase 9, expanded in 12/14; do not bypass payment guard until later phase.
3. Sales and finance (10–14): use shared payment arrangement and allocation services early; implement quote/agreement/invoice PDFs when required by their modules, finalize all six in 14. Test full verified settlement without exceptions.
4. Public website and engagement (15–18): expose only sanitized approved data.
5. Dashboards and notifications (19–20): aggregate approved records once, reuse notification/expiry hooks introduced earlier.
6. Infrastructure and recovery (21–22): configure staging earlier as needed; production readiness gate includes actual recovery test.
7. Validation (23): integration, authorization, concurrency, financial correctness, UI and operational readiness.
8. Launch (24): pilot, approval, manual release, ongoing review.

## Release gates

No production launch until legal/customer PDF requirements reviewed, official branding configured, access tests and critical financial invariants pass, D1 atomic behavior proven, backup restore verified and operational owners trained. No handover override. No new scope without approved requirement change. Progress recorded in [PROGRESS](../PROGRESS.md).

# Development progress

Status: Phases 1–5 complete. The implemented Phase 6 inventory flows passed local verification as reported by the project owner. Phase 6 remains open for the safeguards below.

## Documentation integration

- [x] Review the eight core Markdown files against the repository README.
- [ ] Commit requirements, architecture, permissions, forms, documents, roadmap and tracker separately.
- [x] Review all 33 workflow diagram sources and reconcile the approved corrections in Diagrams 03, 05, and 09.
- [x] Record the approved architecture clarifications and establish root Codex instructions.
- [ ] Replace outdated customer PDF specimens before using them.

## Implementation checklist

### Foundation

- [x] Phase 1: Preserve old project and initialize fresh Nuxt
  - [x] Acceptance: preserve legacy references, pin versions and commit the lockfile, verify clean install, dev startup, and local Workers output
  - [x] Relevant checks pass; commit and record evidence.
- [x] Phase 2: UI and shared tooling
  - [x] Acceptance: Nuxt UI/Tailwind/Geist, responsive layouts, lint/typecheck/test scripts
  - [x] Relevant checks pass; commit and record evidence.
- [x] Phase 3: D1/R2 foundations
  - [x] Acceptance: isolated bindings, Drizzle migrations, private/public file access, guarded write proof
  - [x] Relevant checks pass; commit and record evidence.
- [x] Phase 4: Authentication and accounts
  - [x] Acceptance: invitations, reset, TOTP, fixed sessions, unique users/CEO constraint
  - [x] The project owner reported that the lint, type check, test, build, browser, and email checks worked at `689734e`. Individual command output and test totals were not supplied for this revision.
  - Production initial Admin provisioning and CEO replacement remain open as documented in [Requirements](docs/REQUIREMENTS.md).
- [x] Phase 5: Authorization and common services
  - [x] Acceptance: role/field guards, audit, validation, references, money/time, error handling; concurrency tests
  - Shared role checks, account-list field filtering, LKR and Colombo date utilities, reference allocation and derivation, validation log correlation, and the business audit schema are in the Git history through `8ec6b03`.
  - [x] The project owner reported that all checks in the [Phase 5 verification checklist](README.md#phase-5-foundation-verification) passed at `73d5be9`. Individual output and test totals were not supplied.
### Core operations

- [ ] Phase 6: Inventory and prices
  - [ ] Acceptance: vehicle fields/photos, price approval/history, status/publication, no costs
  - Inventory registration and edits, private photos and auction sheets, price proposals and approvals, branch arrival, and internal publication controls are in Git through `fa2a6c2`.
  - [x] The project owner reported that the local migration, lint, type check, test, build, and browser checks in the [Phase 6 verification checklist](README.md#phase-6-inventory-verification) passed. The checkout was at `5ab31a7` when recorded. Individual output and test totals were not supplied.
  - [ ] Complete the remaining inventory safeguards. Archive and unavailable actions need the exclusive allocation model. Customs clearance belongs to the import milestone flow. Public catalogue queries must exclude private customer-import allocations and restricted vehicles.
- [ ] Phase 7: Customers and internal engagement
  - [ ] Acceptance: unique identity, private ID, notes, enquiry inbox, archive restrictions
  - Customer registration, lookup, contact and restricted identity editing, private ID documents, CEO restore, and internal enquiry intake, linking, notes, and status are in Git through `ff20798`.
  - [x] Record results from the [Phase 7 verification checklist](README.md#phase-7-customer-and-enquiry-verification).
  - The project owner reported that local migrations through `0037`, lint, type checking, and the Workers build passed. The initial test run reported 155 passed and one failed because the Phase 8 allocation test ran before its table migration was generated. The project owner reported that the targeted test and full suite passed after adding `0038_vehicle_allocations.sql`.
  - The project owner reported that the Phase 7 browser checks worked. The checkout was at `0ef02ce` when the report was recorded. Individual browser results, including whether the CEO restore fixture was used, were not supplied.
  - [ ] Enable customer archiving once the system can check active transactions and outstanding balances in the same operation.
- [ ] Phase 8: Reservations
  - [ ] Acceptance: atomic allocation, expiry/reminders, conversion at latest price
  - Reservation creation, exclusive allocation, extension, cancellation, local scheduled expiry, and reminder queuing and list display are in Git through `915dee1`.
  - At `992e8d3`, the project owner's PowerShell output showed no pending local D1 migrations, successful lint and type checking, 164 passing tests across 27 files, and a successful Workers build. The local HTTPS Worker served the reservation list API with HTTP 200, and the scheduled expiry handler completed with zero expiries, releases, and reminders queued.
  - [x] The project owner reported that the remaining [Phase 8 verification checklist](README.md#phase-8-reservation-verification) passed with synthetic reservations. This covers Staff creation and duplicate allocation blocking, search and filters, role restrictions, Manager extension and cancellation with stale-edit rejection, reminder queuing and deduplication, expiry and vehicle release, and Admin API restrictions.
  - [ ] Complete atomic reservation conversion when the sale draft model exists. Read the latest approved selling price at conversion.
  - [ ] Deliver queued reservation reminders through the internal notifications workflow.
- [ ] Phase 9: Imports
  - [ ] Acceptance: stock/customer branches, agreement/advance guard, BL/shipping/clearance, flexible down timing, cancellation/tracking model
  - The company-stock workflow through release and the customer-specific workflow through final-price approval are in Git through `73e98fd`. The branch also contains cash advance recording and verification, hold/resume, cancellation with retained allocation, and tracking revocation.
  - [x] The project owner reported that the [Phase 9 verification checklist](README.md#phase-9-import-verification), including automated checks, the populated `0047` to `0048` migration test, and the browser workflows, passed. The test count was not reported.
  - The committed Phase 9 work was fast-forwarded into local `main` at `e8d77e4`.
  - [ ] Phase 11: Create the linked sale and transfer the vehicle allocation safely. Preserve original verified import payment identities and verification history with the approved transfer workflow.
  - [ ] Phase 12: Complete non-cash evidence and cheque clearance, down payment collection at the agreed stage, and refunds or corrections. Release a cancelled customer's vehicle only after verified financial resolution and separate CEO authorization.
  - [ ] Phase 13: Complete the linked customer import at handover and disable tracking at completion.
  - [ ] Phase 18: Expose the reference-and-phone lookup with Turnstile, rate limits, and sanitized milestones. Honor revocation and cancellation.
### Sales and finance

- [ ] Phase 10: Quotations
  - [ ] Acceptance: approved dynamic variants, expiry/acceptance/revision, no allocation
  - Local and import quotation drafts, review, revision history, expiry, cancellation, renewal, and internal PDF previews are in Git through `547e37d`.
  - [x] The project owner reported that the [Phase 10 verification checklist](README.md#phase-10-quotation-verification) passed on the branch containing `ab703db`. An exact test count and individual browser results were not supplied.
  - [ ] Complete customer-facing PDF generation and private immutable storage with approved letterhead, fonts, and company details. Record manual issuance before allowing customer acceptance and require acceptance before expiry.
  - [ ] Convert an accepted import quotation to an eligible customer import draft. Complete local quotation conversion when the Phase 11 sale draft and allocation workflow exists.
- [ ] Phase 11: Sales and invoices
  - [ ] Acceptance: draft allocation/expiry, Manager approval, signed agreement, invoice revisions, linked import transfer
  - The branch contains direct, reservation, and linked-import sale drafts, CEO approvals, private signed agreements, verified cash advance transfers, confirmation for sales without a Representative, and original invoice snapshots and internal previews through `ea8f41b`. It also contains price revision requests, private agreement evidence, rejection, and CEO authorization of confirmed cancellation with the vehicle allocation retained.
  - [x] The project owner reported that the [Phase 11 verification checklist](README.md#phase-11-sales-and-invoice-verification) passed at `0326533`. The exact test count and individual results were not supplied.
  - The verified Phase 11 work was fast-forwarded from `42bbe5a` into local `main` at `0326533`.
  - [ ] Phase 12: Extend linked-sale transfers to eligible down payment installments as collection is implemented. Use the verified ledger and refund rules to complete confirmed cancellation settlement and enforce safe price revision approval. Preserve original invoice and payment plan snapshots when issuing a revised invoice.
  - [ ] Phase 13: Incorporate handover state into confirmed cancellation and price revision guards and recheck settlement eligibility after a revision.
  - [ ] Phase 14: Capture the historical commission policy for Representative sales and apply it on price revision. Complete customer-ready invoice PDFs when approved branding, specimens, and legal verification are available.
- [ ] Phase 12: Payments/refunds
  - [ ] Acceptance: stage targets, multi-installments, mixed payers, verification, transfer deduplication, refund/correction, manual statement
  - Committed through `c5c3983`: separate sale and import payment stages, cash/bank transfer/cheque recording and verification, private evidence, linked payment transfers and replacement advances, refunds and downward corrections/reversals, and derived Sold status. The branch also includes cancellation settlement and release, agreement-backed invoice revision approval for sales without a Representative, and manual internal statement and refund voucher previews.
  - [x] The project owner reported that the [Phase 12 verification checklist](README.md#phase-12-payments-and-refunds-verification) passed at `c4cc3dd`. Individual results and the exact test count were not supplied. Local `main` was fast-forwarded from `f65bcd1` to `c4cc3dd`.
  - [ ] Phase 13: Reuse the verified ledger in atomic handover finalization and enforce completed-handover restrictions on financial changes. Confirm permitted post-handover refund scenarios before enabling them.
  - [ ] Confirm how upward corrections, rejected executed refunds, and price revision cases where agreement evidence does not apply should be handled. The current workflow supports downward corrections, preserves rejected execution evidence for resolution, and requires evidence for price revision approval.
  - [ ] Phase 14: Finalize customer-ready statement and refund voucher PDFs with approved branding and legal review.
- [x] Phase 13: Handovers
  - [x] Acceptance: checklist, review/CEO approval, atomic full settlement guard, linked import completion
  - The project owner reported that the [Phase 13 verification checklist](README.md#phase-13-handover-verification) passed at `63d190b`. Individual command output and the exact test count were not supplied. Local `main` was fast-forwarded from `13d463d` to `63d190b`.
  - [x] Relevant checks reported passed and phase changes committed. The customer-ready acknowledgement PDF is scheduled with Phase 14 documents.
- [ ] Phase 14: Commissions and customer PDF completion
  - [ ] Acceptance: historical bracket policy, earned/payout/recovery, all six document variants and permissions
  - Commission policies, historical snapshots, Representative assignment, earning, payout, evidenced recovery, CEO-verified Representative repayments and the corrected-earnings leaderboard are committed through `40109aa`. Signed agreement version access, internal handover acknowledgement and paginated payment statement previews are also committed. Future payout offsets and customer-ready PDFs remain open; official branding, specimens, and legal review are not yet available.
  - [x] The project owner reported that the complete [Phase 14 verification checklist](README.md#phase-14-commission-and-internal-document-verification) passed at `40109aa`, including local migration, foreign key check, lint, typecheck, tests, build and browser checks. Exact command output and test count were not supplied. These checks verify the implemented workflows, not the open acceptance items.
  - [x] Verified committed work was fast-forwarded from `phase-14-commissions-documents` into local `main` at `40109aa`. No push or deployment was performed.
### Public website and engagement

- [ ] Owner-directed removal of the home hero, home approach, privacy and website terms CMS workflows and pages is present in the working tree. Homepage copy is static; historical migrations and tables are retained. Lint, typecheck, tests, build and browser checks for this removal have not yet been reported.
- [ ] Phase 15: Public website shell
  - [ ] Acceptance: premium light English pages and consent; home hero/approach editing removed by owner decision
  - The responsive public layout and SSP home page were committed at `7ab9ab1`. CEO-only home hero text revisions and explicit publication were committed at `c95377f`; the user reported migration 0091, the CMS integration test, lint, typecheck, build, and CEO draft/publish browser checks passed.
  - Shared CEO-only revision and publication flow for the home hero and "Our approach" sections was committed at `c665723`. The user reported that lint, typecheck, the CMS integration test, build, and CEO/Manager browser checks passed. Section isolation and permissions have integration assertions.
  - The earlier home text CMS checks passed at the time; that workflow has since been removed by owner decision. The public homepage retains static copy. Public form consent belongs with Phase 17; FAQ and testimonials remain in Phase 18.
- [x] Phase 16: Public vehicle catalogue
  - [x] Acceptance: 12/page, filters, correct labels, no private inventory or video
  - The first public list slice was committed at `718e29d`: sanitized approved/published stock, exclusion of active customer-specific imports, 12-item pagination, search, and a responsive catalogue page. The user reported lint, typecheck, integration test, build, and browser checks passed.
  - Public vehicle detail and guarded photo streaming were committed at `e9b42b6`. The user reported lint, typecheck, integration test, build, and private detail/photo URL checks passed.
  - Attribute filters and sold labels derived from the verified payment ledger were committed at `39453b5`. D1 assertions cover full settlement and a reopened balance. The user reported lint, typecheck, catalogue integration test, build, and browser filter/status checks passed.
  - [x] Verified commits were fast-forwarded from `phase-16-public-catalogue` into local `main` at `39453b5`. No push or deployment was performed.
- [x] Phase 17: Public engagement
  - [x] Acceptance: enquiry, appointments, test-drive/import requests, Turnstile/rate limiting, confirmation email
  - Public enquiry submission was committed at `47feead`. The user reported migration 0092, lint, typecheck, focused tests, build, and browser checks passed. The form records consent time and a website ENQ reference in the shared inbox. Legal review of the consent notice remains open after the privacy CMS removal.
  - Public showroom and test-drive requests were committed at `da19b85`. The user reported migration 0093, lint, typecheck, appointment tests, build, and browser checks passed. Requests use the shared ENQ inbox without allocation or automatic email.
  - Versioned CEO/Manager/Staff appointment decisions were committed at `31b2952`. The user reported migration 0094, lint, typecheck, the appointment decision test, build, and browser role/history checks passed.
  - Manual appointment confirmation email was committed at `a688373`. The user reported migration 0095, lint, typecheck, email and decision tests, build, and safe browser checks passed. Provider acceptance and uncertain results remain separate from inbox delivery; no real email was sent during implementation.
  - Public import requests were committed at `bf22883`. The user reported migration 0096, lint, typecheck, focused test, build, and browser checks passed. Submission stores an ENQ inbox record without creating an import order.
  - CEO/Staff conversion of a linked public request into a customer-specific import draft was committed at `1fcb07f`. The existing import draft form is prefilled from the request; D1 guarded creation links the source once and preserves normal import creation. The integration test covers concurrent conversion, authorization and payment terms. The user reported migration 0097, lint, typecheck, integration test, build, and CEO/Staff browser checks passed.
  - [x] Relevant checks pass; commit and record evidence. Verified Phase 17 commits were fast-forwarded into local `main` at `2966500`; no push or deployment was performed.
  - Real Brevo delivery remains unverified; the email test uses a mock provider. Legal review of public consent wording remains open.
- [ ] Phase 18: Public import tracking and content
  - [ ] Acceptance: reference+phone sanitized milestones, disable at completion, FAQ/testimonials; privacy/terms CMS removed by owner decision
  - Public import tracking lookup was committed at `33e4ac4` with phone normalization, Turnstile, per-IP rate limiting, and a sanitized milestone response. The lookup excludes draft, cancelled, revoked, released and completed imports. The user reported lint, typecheck, integration test, build, and browser checks passed.
  - A static public FAQ based on the existing reservation, import, appointment, tracking and handover rules was committed at `e0809a8`. The user reported lint, typecheck, build, and desktop/mobile review passed.
  - CEO-only privacy and terms revision/publication controls were committed at `018026a` with generated migration 0098. Public pages read published revisions only. The user reported migration, lint, typecheck, integration test, build, and browser checks passed. No official text is available; both pages remain unpublished.
  - The earlier privacy/terms checks passed at the time; those workflows and pages have since been removed by owner decision. Migration 0098 and its database tables remain to preserve migration history. Testimonial editing and publication remain open: delegation and consent evidence are unconfirmed. Public forms still record consent time only; legal review of their notice is open.
  - Verified Phase 18 commits were fast-forwarded from `phase-18-public-tracking-content` into local `main` at `82bdd5e`. Phase 18 remains open for the content and consent dependencies above; no push or deployment was performed.
  - [ ] Relevant checks pass; commit and record evidence.
### Dashboards and notifications

- [x] Phase 19: Five dashboards
  - [x] Acceptance: authorized metrics, period comparisons, drill-down and operational tables; no reports
  - Admin-only technical dashboard was committed at `70a5bff` with aggregate account/session counts, a rolling 30-day activation comparison and a link to account management. It does not return names, contacts or business/financial data. The user reported lint, typecheck, integration test, build, and Admin/non-Admin browser checks passed.
  - CEO-only business dashboard was committed at `f5065e8` with active workflow counts, pending payment verification count, completed handovers, a rolling 30-day sale confirmation comparison and authorized operational links. The user reported lint, typecheck, both dashboard integration tests, build, and CEO/non-CEO browser checks passed. The later shared financial section supplies authorized monetary totals.
  - Manager-only dashboard was committed at `52aba16` with open enquiries, active reservations, confirmed sales, pending sale payment records, handovers awaiting review, and a 30-day enquiry comparison. The user reported lint, typecheck, integration test, build, and Manager/non-Manager browser checks passed.
  - Staff-only operational dashboard was committed at `b4fc292` with open enquiries, appointment requests without decisions, active reservations and imports, handover cases, and a 30-day enquiry comparison. It returns no prices or payment data. The user reported lint, typecheck, integration test, build, and Staff/non-Staff browser checks passed.
  - Representative-only dashboard was committed at `a8f4a74` with own assigned sales, completed handovers, corrected earned commission, shared leaderboard rank and a 30-day handover comparison. It reuses the leaderboard's commission aggregation. The user reported lint, typecheck, commission integration test, build, and Representative/other-role browser checks passed.
  - CEO/Manager financial totals were committed at `7cf9a40` for confirmed sales awaiting handover, including cancellation-pending obligations. They reuse the verified sale ledger and aggregate net receipts, positive outstanding and excess credit separately with BigInt. The user reported lint, typecheck, integration test, build, and CEO/Manager/other-role browser checks passed. The user confirmed that overdue balance uses each sale's final-balance due date recorded from its customer agreement.
  - Shared 7/30/90-day comparison filters and accessible bar comparisons were committed at `4b8478c` on all five dashboards. Every dashboard API validates the period. The user reported lint, typecheck, all five dashboard integration tests, build and browser period checks passed.
  - Sale agreement due-date capture, migration `0099`, agreement history and CEO/Manager overdue totals were committed at `8a81cd0`. Existing agreements without a structured due date remain in outstanding totals and are excluded from overdue totals. The user reported the local migration, lint, typecheck, both integration tests, build and signed-agreement/overdue browser checks passed.
  - [x] Relevant checks pass; commit and record evidence. Verified Phase 19 commits were fast-forwarded into local `main` at `af6292e`; no push was performed.
- [x] Phase 20: Notifications and scheduled tasks
  - [x] Acceptance: persistent 90-day notifications, 60s poll, expiry jobs, delivery status/retries, no excluded events
  - Reservation reminder notifications for all active CEO, Manager and Staff users were committed at `8137dc7` with per-recipient deduplication, private list/read/archive endpoints, an authorized record link, a 60-second visible-page poll, and integration coverage. The user reported migration `0100`, lint, typecheck, the integration test, build and browser checks passed. Documentation was committed at `f2df741`.
  - Daily UTC midnight cleanup and the 90-day retention boundary test were committed at `b4a2fa2`. The user reported lint, typecheck, the integration test, build and local daily scheduled-event check passed. Documentation was committed at `822c455`.
  - CEO-only notification of pending handover review submissions was committed at `7407c0f` using audited submission events and the existing 15-minute scheduler. The reader and action services recheck current CEO role. The user reported migration `0101`, lint, typecheck, both integration tests, build and CEO/other-role browser checks passed. Documentation was committed at `1e9eaab`.
  - Sale and customer-import pending-payment alerts for active CEO and Manager users were committed at `b960f2d` with deduplication and payment-screen links. The user reported migration `0102`, lint, typecheck, all three notification integration tests, build and browser checks passed. Documentation was committed at `d24b807`.
  - CEO-only Manager handover finalization approval alerts were committed at `66a3890` using pending approved reviews, with deduplication and current-role checks. The user reported migration `0103`, lint, typecheck, the handover notification integration test, build and browser checks passed. Documentation was committed at `062ee3d`.
  - Daily deletion of expired password-reset tokens and TOTP enrollment challenges was committed at `5cbf37f`. Invitation rows remain to preserve linked email acceptance history and are already blocked by expiry checks. The user reported lint, typecheck, the retention integration test, build and daily scheduled-event checks passed. Documentation was committed at `4862530`.
  - An unread-notification count in the account navigation, visible-page 60-second refresh and recipient-aware count service were committed at `257caeb`. The user reported lint, typecheck, both notification integration tests, build and unread-navigation browser checks passed. Documentation was committed at `7c61b9d`.
  - CEO-only alerts for pending Manager vehicle-price proposals and Manager-created sale drafts were committed at `d04a614` with migration `0104`, deduplication and authorized links. The user reported all listed migration, lint, typecheck, integration, build and browser checks passed. Documentation was committed at `88362dd`.
  - The user confirmed that transactional email retries remain manual until production and uncertain provider outcomes require reconciliation before retry. No automatic retry policy is approved.
  - An Admin-only, customer-data-free appointment email delivery-status view was committed at `62c4bce`. The user reported lint, typecheck, the appointment email integration test, build and browser checks passed. Documentation was committed at `efa20f6`.
  - Audited Admin reconciliation and manual resend authorization for uncertain appointment emails were committed at `0d9a71d` with preserved numbered attempts and migration `0105`. The user reported the verification checks passed; documentation was committed at `f0a8fce`.
  - Invitation email attempt statuses and an Admin-only technical view were committed at `e554d39` with migration `0106`. The user reported the verification checks passed; documentation was committed at `61b1dbd`.
  - Password-reset email attempt status and an Admin-only technical view were committed at `7aaf1bb` with migration `0107`; documentation was committed at `992db6c`. That version's delivery history contained no account identity, address or reset token.
  - Audited Admin reconciliation for uncertain invitation email attempts, with a one-time authorization before manual link replacement, was committed at `d6f3ec7` with migration `0108`; documentation was committed at `a3e7bb8`.
  - Notification unread counts and read/archive actions were aligned with the list's record-existence checks at `413a24b`; documentation was committed at `35ea8e1`. A missing target record no longer leaves an unusable unread badge.
  - The user confirmed that an uncertain password-reset email must block later requests for the same account until Admin confirms Brevo nonacceptance. Account-linked guarded attempts, an audited one-time authorization, and an Admin-only reconciliation control were committed at `3df1b2a` with migration `0109`; documentation was committed at `e6adfca`. The public response remains generic and the technical API omits account identifiers and recipient addresses.
  - The user reported that the full Phase 20 checklist passed on the current commits, including migration `0109`, notification roles, 90-day retention, scheduled jobs, email reconciliation, lint, typecheck, tests, build and browser checks. Production backup failure alerts depend on Phase 22's backup workflow; specific security-alert triggers are not defined in the approved requirements and remain open for the relevant operations phase. Neither is marked as implemented here.
  - [x] Relevant checks pass; commit and record evidence.
### Infrastructure and recovery

- [ ] Phase 21: Infrastructure and deployment
  - [ ] Acceptance: local/staging/prod separation, CI, manual deploy/migration and rollback process
  - A checks-only GitHub Actions workflow is implemented locally on `phase-21-infrastructure`. It uses `.node-version` for Node `24.18.0` and runs locked npm installation, lint, typecheck, tests, a Nuxt Cloudflare build and a Worker output check. No deploy step or Cloudflare credentials were added. User-run local checks and the first GitHub Actions run are pending.
  - Deployment readiness review documented in `README.md`: remote resources are not provisioned in the repository; the current authentication paths are gated by local-only flags and origin settings. Staging/production configuration, remote authentication, CI runner verification, staging migration/deploy validation and the production release procedure remain pending. No remote migration or deploy was performed.
  - The session gate now accepts an opt-in `ENABLE_AUTH_SESSIONS=true` with a bare HTTPS `AUTH_APP_ORIGIN`; invalid remote origins fail closed and cannot fall back to local settings. Local session configuration remains available. The user committed this initial gate at `f099a62`; no remote configuration or deployment was added.
  - Invitation activation and email, TOTP enrollment, and password reset now accept the same opt-in remote gate and origin matching while preserving local paths. A password-reset endpoint test covers remote origin acceptance and rejection. Remote resource provisioning and staging security acceptance remain pending.
  - Added route-level remote-origin regression tests for invitation activation, TOTP enrollment and password reset. They assert a mismatched origin is rejected before binding access and a matching origin reaches the binding prerequisite.
  - CI now also invokes a Wrangler dry run against Nuxt's generated `.output/server/wrangler.json` after the build. Local and GitHub runner results remain pending; this is a package validation step, not a deploy or remote environment acceptance.
  - Added a non-runnable remote Wrangler binding template with placeholders and disabled remote sessions. Staging/production IDs, bucket names, hostnames, secrets, Access protection and generated-config preservation are unverified; no resource was created or deployed.
  - Added a local preflight for two completed remote configurations and unit cases for separate resources, shared resources, placeholders and local settings. Real environment checks remain pending; the preflight cannot verify Cloudflare account state or secret presence.
  - The user confirmed that no remote D1 or R2 resources exist. Added a staging-first manual setup procedure and made the preflight accept staging alone; separate production setup remains later. No resource creation or deployment occurred.
  - Added a read-only generated-Worker-config comparison with unit cases for preserved and dropped bindings. It is intended for a future completed staging config; the current binding-free build output should fail it.
  - An initial full-suite run had 285 passed and one timeout in the long direct-sale D1 integration case (`15_000` ms). Its individual timeout was raised to `45_000` ms. The user reported that the targeted D1 test, full suite, lint, typecheck and Worker-output unit test all passed on commit `ead1cb2`; exact rerun counts were not supplied. GitHub CI, staging resources, remote migrations/deploy and production release checks remain unverified.
  - On `phase-21-staging`, the owner recreated an isolated APAC `ssp-db-staging` and two Standard R2 staging buckets after clearing the account's previous resources. Cloudflare Access now lists `SSP staging` for the staging workers.dev hostname with the `SSP staging walkthrough` policy. The owner created a staging Turnstile widget and supplied its public site key; the secret remains outside Git. The staging config preflight, Nuxt build, generated binding check, Wrangler dry run, lint, typecheck and full suite passed as reported by the owner (65 files, 284 tests). After adding the staging-only guarded first-Admin script, the owner reported lint, typecheck and the focused D1 suite passed (37 tests); the script's actual remote execution remains unverified. The owner then applied all 110 migrations to the isolated staging D1 database; a follow-up remote list showed no pending migrations, and D1 info showed 87 tables on the reviewed database UUID. No Admin bootstrap or Worker deployment has run. Brevo staging email remains unconfigured.
  - [ ] Relevant checks pass; commit and record evidence.
- [ ] Phase 22: Backup/recovery
  - [ ] Acceptance: daily 03:00 SL backups, retention, encrypted offline copy, isolated restore drill
  - [ ] Relevant checks pass; commit and record evidence.
### Validation

- [ ] Phase 23: System validation
  - [ ] Acceptance: 80% business logic coverage target, dataset/concurrency, security, recovery, browser and role acceptance tests
  - [ ] Relevant checks pass; commit and record evidence.
### Launch

- [ ] Phase 24: Pilot and launch
  - [ ] Acceptance: training, limited pilot, CEO/operator approval, production smoke tests, first two weeks daily review
  - [ ] Relevant checks pass; commit and record evidence.

## Evidence log

| Date | Phase/task | Commit | Verification |
|---|---|---|---|
| 2026-12-08 | Initial audit and documentation reconciliation | Base `d98f29e` | Inspected checkout, local history, configured remote host, and available tools. Reviewed requirements and diagram sources. No application implementation verified. |
| 2026-12-08 | Legacy reference inventory and preservation | Legacy `b7e0e2a` | Preserved eight [branding reference files](https://github.com/scredy/ssp_v1/tree/b7e0e2aa5154795b42b97a9fe76359ba026a16cf/apps/web/public/branding) locally under the ignored `docs/reference-assets/` directory. Verified each copy against its original Git blob hash. Official branding approval and Nuxt initialization are pending. |

## Open items

- Confirm the official SSP branding source and obtain updated customer PDF specimens in their relevant development phases. Phase 1 can proceed while these are pending.
- Legal review of consolidated statements, invoices and contractual wording.
- Decide physical schema, API contracts and runtime-compatible libraries during relevant phases.
- Review proposed form/permission details before enabling them.
- Validate full settlement and allocation guards against concurrency.

Update only after real checks; record blockers and never infer completion from a diagram or plan.

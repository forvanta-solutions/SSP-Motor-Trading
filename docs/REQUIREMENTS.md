# SSP Motor Trading — Business Requirements

Status: consolidated approved business baseline; implementation decisions marked **Proposed** or **Open** are not additional approved scope. Updated payment and six-document decisions supersede previous versions. Currency LKR; business timezone Asia/Colombo; customer-facing language English. Workflow diagrams: [index](diagrams/README.md).

## 1. Objectives and boundaries

One internal system and public website for SSP. Track vehicles from acquisition channel through sale and handover; ensure exclusive allocation, verified financial transactions, auditability and role-specific access. Support local stock, company-stock imports and customer-specific imports. Finance scope is sales revenue, verified payments, refunds, outstanding balances and commissions, not general ledger/banking accounting.

Excluded: purchase/acquisition/import/customs costs, supplier management, maintenance and expenses, discounts/extra charges, profit or below-cost calculations, dedicated reports and report PDF/CSV/Excel exports, customer loan repayment management, inspection workflow and operational ETA tracking, outstanding-balance handover exceptions. Transactional PDFs, operational tables and dashboards remain.

## 2. Accounts and access

Five roles: Admin (technical/account management and non-sensitive summaries), CEO (business authority), Manager (authorized operational/financial work), Staff (operational work), Representative (own assigned sales/commission and shared leaderboard). Enforce restrictions on server for every record, field, file and action; see [permissions](PERMISSIONS.md).

Admin invites non-Admin accounts; exactly one CEO. Unique username/email and required phone; no public signup or customer accounts. Email invitation expires after 24 hours, password reset after one hour; single-use tokens; username/password login; mandatory TOTP for Admin and CEO, recovery codes; fixed eight-hour revocable sessions. Rate-limit authentication and log failures. Revoke sessions after reset/account disable. Admin must not gain business-data privileges simply by technical role. Initial Admin provisioning and CEO replacement procedure: Open.

## 3. Vehicle inventory

CEO/Staff create, edit and publish authorized vehicle records. Record make, model, grade, chassis (mandatory before sale), registration if applicable, manufacture and first registration years, category/body, exterior/interior colors, fuel, transmission, engine capacity, mileage, drivetrain, seats, EV battery/range where applicable, condition, origin/import country, auction grade/sheet (internal), branch and arrival, selling price, listing title/description/features and negotiability. Optional internal video URL, not public. Up to ten photos, 5 MB each; optimize to WebP and create thumbnails. No featured/supplier fields.

Lifecycle: Incoming, Available, Reserved, Sale in Progress, Sold, Handed Over, Unavailable, Archived. Distinguish physical arrival, exclusive allocation, price approval and publication. Approved price required before public listing or reservation; incoming approved stock may be listed Coming Soon. Customer-specific allocated stock stays private. Confirmation requires branch arrival and customs clearance where applicable. Archive/unavailability must not defeat an active allocation. Sold means full verified settlement; if settlement becomes invalid before handover, restore appropriate sale-in-progress state without releasing allocation. Diagram 02, 18.

## 4. Selling prices

CEO sets/approves prices; Manager proposes. Retain price history. Negotiated price requires CEO approval; proposed transaction-specific price does not automatically update public listing price. Reservation locks vehicle, not selling price; use latest approved price when converted. Customer import can have fixed or estimated price, with CEO final approval before sale. Confirmed sale price revision requires CEO approval, customer agreement as applicable, preserved invoice history, revalidated payment arrangement, commission recalculation and handover eligibility. No costs/discounts/charges. Resolve excess verified funds through authorized settlement; no silent write-offs.

## 5. Customers and enquiries

Individual customers only. Unique phone, email, NIC or passport; link existing record rather than duplicate. Address and ID document required before import/sale confirmation. Private files max 5 MB; Staff can submit ID but only CEO/Manager can retrieve/view sensitive ID. Shared enquiry inbox for walk-ins, calls, website, WhatsApp; link customer, append notes and communications. CEO/Manager archive only if no active transaction or outstanding balance; CEO restores. Public submissions require privacy acknowledgement and spam protection. No customer login.

## 6. Reservations

CEO/Manager/Staff can create immediately without deposit or approval, for eligible vehicle with approved price and no conflicting allocation. Atomically lock vehicle. Explicit expiry date/time; remind internally 24 hours before expiry; scheduled checks every 15 minutes. CEO/Manager extend before expiry, cancel with reason or convert atomically to sale draft using latest approved price. Expiry/cancellation releases lock; history retained. Quotations and appointments do not reserve stock.

## 7. Quotations

Optional local or import quotation, one registered customer and one vehicle or requested specifications. CEO/Manager/Staff prepare; CEO/Manager approve. Include approved offer price, validity, required advance if import, separate down payment and final settlement arrangement, terms and warranty/delivery where applicable. Manually issue one Vehicle Quotation PDF. Record customer acceptance before expiry and conversion; revisions require approval again; retain history. Quotation does not allocate inventory. Conversion creates eligible sale or import draft, subject to current approvals and allocation.

## 8. Imports

Company stock: no customer advance required. Customer-specific: registered customer, signed import agreement, ID/address, fixed or estimated agreed price, separate advance and down payment plan. CEO approves order; required advance fully verified before purchase. Down payment may be collected at the agreed time before/during/after import; multiple installments. Purchase creates Incoming inventory; CEO approves Bill of Lading (no BL upload requirement); shipping RoRo/container, arrival in Sri Lanka, customs clearance, branch arrival. No inspection, costs or ETA management. Company stock import completes after clearance/arrival and release when ready; price approval before listing/reservation. Customer stock remains allocated/private; CEO finalizes price, linked sale created, eligible verified payments transferred before confirmation; import completes only at completed handover.

CEO controls hold, resume, cancellation and release. Cancellation resolves refund/financial obligations and allocation before release; preserve record. Public tracking uses import reference + phone; generic error on invalid lookup, non-sensitive milestones and vehicle summary only, no downloads, disable at completion/revocation. No import-progress notifications. Diagram 08, 09.

## 9. Sales and allocation

One vehicle per sale, direct/reservation conversion/linked customer import. CEO/Manager create sale; ordinary draft expires after 24 hours (15-minute checks), linked import draft exempt. Acquire/transfer exclusive lock atomically. Incoming drafts allowed, confirmation only after clearance/branch arrival. Optional Representative; negotiated price CEO-approved. CEO approves Manager-created sale before confirmation; CEO/Manager confirm after approvals. Require active customer, address and ID, chassis, signed sale agreement, valid payment arrangement and applicable commission policy. No ordinary draft sale payments; eligible import payments transferred with CEO approval before confirmation. Generate invoice at confirmation. CEO/Manager cancel drafts with reason; CEO authorizes confirmed cancellation, retains allocation until financial settlement; completed sales cannot be cancelled. Keep all history. Confirmed price revisions follow section 4. Diagram 10, 11, 18.

## 10. Payment arrangements and verification

Confirmed policy:

- Advance: positive required amount for customer-specific imports only; separately agreed, verified in full before purchase. It reduces total price but does not count toward required down payment.
- Down payment: required for all vehicle sales, default LKR 35,000,000 editable per transaction. Manually specify lower amount for vehicles below default; also reduce if advance plus default exceeds price. Customer import timing flexible per agreement.
- Final balance: customer, finance company or combination; multiple payments allowed for each stage. Finance company approval or promised transfer is not receipt of funds. SSP does not manage borrower repayments. The CEO/Manager dashboard overdue balance uses the sale-specific final-balance due date recorded from the customer agreement; an unsettled confirmed sale is overdue only after that date.
- For approved price P, required advance A (zero for local), required down payment D: planned final amount = P - A - D; A + D cannot exceed P, required applicable amounts positive. Final amount may be zero. Revalidate after price revision.

Example: P 50,000,000; A 500,000; D 35,000,000; final 14,500,000. Two down installments of 20m and 15m satisfy D; final may be 4.5m customer plus 10m finance company. Local sale at same price has no advance, final 15m. Cheaper vehicle P 11.05m with A 0.5m may use manually agreed D 5m and final 5.55m.

CEO/Manager record and verify payment; Manager cannot verify own; CEO can. Record stage, payer, amount, method, actual date, evidence (cash optional; otherwise required), backdate reason when applicable, transaction reference as appropriate. Cheques must clear before verification. Pending/rejected funds do not count. Verify with atomic balance/amount checks; prohibit concurrent overpayment. Verified records immutable; changes via CEO-authorized correction/reversal, not overwrite. PAY independent, REC derived on verification. No automatic payment statement PDF/email; CEO/Manager manually generate/download.

Net verified receipts = verified payments less executed verified refunds and applicable monetary reversals/corrections (each effect counted once). Outstanding = current approved price minus net verified receipts; distinguish an excess/credit from settlement. Exact zero plus required stage satisfaction and other business conditions is financial handover eligibility. Proposed technical design: integer minor units, separate stage and payer fields; explicit handling for refunds/reversals against original stage; validate per-stage limits and outstanding total. Nonfinancial corrections do not alter sums. Transfers preserve PAY/REC, dates, stage, payer, evidence and verification; one active allocation, history retained; no duplicate revenue or statement entry. See diagrams 12–14, 31–33.

## 11. Refunds and corrections

CEO authorizes, executes/records evidence and verifies refunds; allow cancellation before execution with reason. Separate REF voucher after verification. Refunds linked to original payment; no refund above eligible net amount. CEO-only corrections/reversals with reason and evidence; append history, no reversal after completed handover. Payment corrections appear in statement, not separate PDF. Update balances, financial indicators and commission review; invalidate pre-handover eligibility when required. Open: legal treatment and permissible post-handover refund scenarios; no normal post-handover collection workflow.

## 12. Handovers

**Full verified settlement mandatory, no exceptions, including CEO.** Advance if applicable and down payment must be fully verified, net balance exactly zero, sale confirmed, arrival/clearance and documents complete. No repayment deadline after handover, no outstanding-balance exception approval. CEO/Manager/Staff prepare and submit; CEO/Manager review; Manager finalization requires CEO approval, CEO may finalize directly. Record actual delivery date/time at SSP branch, collector name, ID, phone, relationship for third party, mileage, required keys/spare, registration, invoice, agreement, receipts/payment evidence, import clearance, warranty, owner manual, accessories and customer acknowledgement checklist; applicability recorded. No signed acknowledgement upload or completed reversal. CEO may cancel incomplete attempt, retain history. Immediately recheck payment and all approvals in atomic finalization; refund/reversal/price change can reopen balance and block handover. Finalization completes sale and linked import, marks vehicle handed over, disables tracking, evaluates commission and issues acknowledgement. Diagram 15, 18, 33.

## 13. Representative commissions

Independent representatives; optional assignment before handover. CEO or Manager may assign or change the Representative after sale confirmation and before handover with an audit reason. CEO configures versioned flat bracket rates applied to entire approved selling price; policy effective at original sale confirmation retained. If no policy was captured at confirmation, a CEO-created policy effective on the original confirmation date may be selected when a Representative is assigned and must then remain preserved. No cost-based tests or fixed default rates. Estimate until both full verified settlement and completed handover. Inactive representative entitlement CEO decision. CEO approves full per-sale payout; CEO/Manager record and verify with evidence; Manager cannot verify own. Retain payout history. A recoverable commission amount may be created only by an explicit CEO-approved commission correction with reason and evidence; preserve the original verified payout. Record a separate Representative repayment against that recovery; CEO records and verifies with evidence. Future payout offsets may be added later with separate authorization. Representatives view own assigned sales, commissions and shared leaderboard only; no representative notifications. Diagram 16.

## 14. Public website and CMS

Premium light English website; catalogue 12 vehicles per page, search/filter by supported vehicle attributes. Show approved published stock, incoming Coming Soon, reserved/sold labels as applicable; exclude private customer allocations, sensitive details and internal video. Public enquiries, showroom/test-drive appointments and dedicated import request; consent, Turnstile and rate limits. Appointments do not reserve; CEO/Manager/Staff confirm/reject/reschedule, manual confirmation email. CEO/Staff convert import requests into drafts. CMS version history; static FAQ; testimonials require consent; privacy/terms CEO-controlled. No signup. Public forms never expose internal records.

## 15. Customer documents and references

Six types only: Vehicle Quotation (local/import), Vehicle Agreement (sale/import, separately signed at each applicable stage), Customer Payment Statement (manual download), Sales Invoice (original/revised versions), Vehicle Handover Acknowledgement, Refund Voucher. No separate payment-stage confirmations, outstanding statement, correction document or invoice adjustment document. Preserve issued snapshots and approvals. Legal review of receipts, invoice/tax revisions and agreement wording before production. See [documents](DOCUMENTS.md).

13 visible references: VEH, RES, IMP, QUO, SAL, INV, PAY, REF, COM, ENQ use `PREFIX-YYYY-NNNNNN` with independent annual counters; CUS uses `CUS-NNNNNN` continuous; REC derived from PAY and HND from SAL, inheriting original year/sequence. Eleven independent counters, ten reset Jan 1 Asia/Colombo. Company-wide atomic allocation, UUID internal IDs, no reuse or manual edits. Historical handover attempts use internal IDs; one completed handover per sale. No extra PDF reference sequence.

## 16. Dashboards and notifications

Five dashboards: Admin technical/non-sensitive summaries; CEO business/financial; Manager authorized operational/financial; Staff operational; Representative own sales/commissions and shared leaderboard. Rank the shared leaderboard by total earned commission in LKR after CEO-authorized commission recovery corrections. Charts, periods, comparisons, filters and links to authorized operational tables; search/filter/sort/pagination. Verified payments, outstanding and overdue before handover, pending verifications retained. No report pages/exports/profit metrics. Proposed additional stage/finance/fully-paid-awaiting-handover indicators; final component inventory not confirmed here.

Persistent in-app notifications 90 days, poll 60 seconds while active, read/archive and authorized record link. Approval events, payment verification, handover review/finalization, reservation expiry reminders and security/backup events as applicable. Send each reservation expiry reminder to all active CEO, Manager and Staff users. Notify only the active CEO when a handover is submitted for review. Notify all active CEO and Manager users when a sale or customer-import payment is recorded and awaits verification. No Rep/import progress or outstanding-handover exception notifications. Transactional email via Brevo for invitations, resets, appointment confirmations and other authorized events; no auto payment statement email. Deduplicate events and preserve delivery status. Keep all transactional email retries manual until production; Admin reconciles uncertain appointment emails against Brevo and may authorize a manual resend only after confirming nonacceptance. An uncertain password-reset email blocks later requests for that account until Admin confirms Brevo nonacceptance and authorizes another request; the public response stays generic. Scheduled 15-minute reservation/draft expiry and daily cleanup.

## 17. Non-functional and operational requirements

Nuxt modular monolith, TypeScript, Cloudflare Workers/D1/R2, isolated local/staging/production, free-tier-first with upgrades when required; manual deployment. Security: HTTPS, server-side role/field/ownership checks, session revocation, input validation, rate limits, private uploads, audit trail of actor/time/reason/versions, no secrets or sensitive data in logs. Backups daily 03:00 Sri Lanka, incremental media, seven daily/twelve weekly/twelve monthly database retention, monthly encrypted offline copy, quarterly isolated restore test. RPO target 24h for accessible backups, RTO 4h; account loss may exceed RPO. CEO authorizes destructive restore. See [architecture](ARCHITECTURE.md).

Testing: Vitest/Nuxt and Playwright; 80% business logic coverage target, ten concurrent users, representative dataset 1,000 vehicles, 2,000 customers and sales, 10,000 payments. Validate role restrictions, atomic allocation and reference generation, financial precision/overpayment, transfers, all stage and payer combinations, stale approvals, no CEO override, refunds/reversals/revisions, file access, restore and smoke tests. Staging validation, training, limited pilot, CEO business and operator technical approval, daily review first two weeks then monthly maintenance.

## 18. Delivery and open decisions

Eight milestones / 24 phases; see [roadmap](ROADMAP.md). Fresh initialization after preservation of old repository/branding; small Conventional Commits and local merges after checks. No implementation completion inferred from documentation.

Open before relevant implementation: physical database schema and transaction primitives; exact API contracts; authentication library and bootstrap procedure; approved production document wording, logo, bank instructions and legal/tax requirements; detailed finance metadata (proposed); exact dashboard components, field enumerations and edge-case policies not explicitly confirmed. Do not treat examples, proposed fields or unverified legal assumptions as approved policy. Changes to confirmed requirements require explicit approval and updates to affected diagrams and specifications.

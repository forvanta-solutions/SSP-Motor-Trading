# Application form catalogue

Implementation baseline derived from requirements and diagrams. Fields marked conditional are required when applicable. Exact control enumerations, maximum text lengths and non-confirmed metadata are proposed until module review. All forms validate server-side, enforce [permissions](PERMISSIONS.md), return field errors and preserve entered data on rejection. References, calculated totals, audit actor/time, verification and workflow status are server-managed, never trusted from input. Approval actions carry record/version and decision; rejection/cancellation/override of editable defaults records reason where required. Monetary fields use LKR, positive values and exact currency precision; dates use Asia/Colombo display. Sensitive uploads private, max 5 MB. No costs, discounts, charges, loan schedules or handover exceptions.

## Authentication and accounts

| Form | Inputs / controls | Validation / behavior |
|---|---|---|
| Invite account | username, name, unique email, required phone, role | Admin only; non-Admin roles; one CEO; 24h email token |
| Resend/revoke invitation | account, action | Admin; invalidate previous token |
| Accept invitation | token, password, confirmation | unused valid token; activate account |
| Login | username, password | rate limit; account active; MFA if required |
| TOTP setup / verify | code; recovery code alternative | Admin/CEO mandatory; single-use recovery codes |
| Forgot/reset password | email or username (proposed lookup); token, new password/confirmation | generic response; 1h token; revoke sessions |
| Account edit/disable | profile fields, authorized role/status, reason | unique identifiers, CEO constraint, revoke sessions on disable |
| Own profile/password | phone number for contact edits; current/new password for password changes | all five roles may update their own phone number; reauthenticate as needed for password changes |

## Inventory and pricing

Vehicle creation/edit (CEO/Staff): text make/model/grade, chassis (unique when supplied; required before sale), registration optional, manufacture/first-registration year, category/body, exterior/interior color, fuel, transmission, engine cc, mileage, drivetrain, seats, EV battery/range conditional, condition, origin/import country, auction grade and internal auction sheet where applicable, branch, arrival date/status, listing title, description, features, negotiable toggle, internal video URL optional. Photos upload up to ten, 5 MB each, optimize WebP/thumbnails; validate file and preserve ordering. Required applicability and exact enumerations to be refined at inventory implementation. No purchase price/cost fields.

| Form | Inputs | Validation / behavior |
|---|---|---|
| Set/propose price | vehicle, positive selling price, reason | CEO sets/approves; Manager proposes; retain history |
| Price decision | proposal, version, approve/reject, reason | CEO; revalidate current state |
| Publish/unpublish | vehicle, action | approved price; customer allocations private |
| Arrival/status update | vehicle, branch, arrival date, applicable clearance | valid state; cannot manually bypass sale/handovers |
| Archive/unavailable | vehicle, reason | preserve active allocations; authorized state only |
| Negotiated price | sale, proposed price, reason | CEO approval; revalidate arrangement |

## Customers and engagement

| Form | Inputs | Validation / behavior |
|---|---|---|
| Register/edit customer | name, phone, email, NIC or passport, address, ID file, notes | unique phone/email/ID; address and ID before confirmation; Staff upload-only ID |
| Link duplicate/customer | existing customer selector, enquiry | avoid duplicate, no merge automation assumed |
| Notes / contact log | customer/enquiry, channel, date, notes | append history; authorized view |
| Archive/restore | customer, reason | no active transaction/balance; CEO restore |
| Public enquiry | name, contact, message, vehicle optional, consent, Turnstile | rate limit, sanitize, ENQ reference |
| Showroom/test-drive request | name/contact, type, vehicle if test drive, preferred date/time, notes, consent, Turnstile | no allocation; proposed availability reviewed manually |
| Appointment decision | request, confirm/reject/reschedule, date/time, reason | CEO/Manager/Staff; confirmation email manually triggered |
| Public import request | name/contact, requested vehicle specs, message, consent, Turnstile | shared inbox; CEO/Staff conversion to import draft |
| Enquiry disposition | enquiry, linked customer, follow-up note/status | retain communication history |

Enquiries start as **New**. CEO, Manager, and Staff can move New enquiries to **In follow-up** or **Closed**, close enquiries in follow-up, and reopen closed enquiries to **In follow-up**. Record the author and time of each status change. Linking a customer leaves the status unchanged.

## Reservations and quotations

| Form | Inputs | Validation / behavior |
|---|---|---|
| Reserve | customer, vehicle, expiry date/time, notes | approved price, eligible allocation; no deposit/approval |
| Extend | reservation, new expiry, reason | CEO/Manager before expiry |
| Cancel | reservation, reason | release lock atomically |
| Convert | reservation, sale details | current approved price; atomic transfer |
| Quotation draft/revision | local/import type, registered customer, vehicle or specs, price basis/amount, validity, warranty/delivery/terms, payment arrangement | one vehicle; CEO/Manager approval; revision reapproval |
| Quotation decision | version, decision/reason | CEO/Manager; approved PDF available |
| Issue/accept/cancel/convert | quotation, action, acceptance date/evidence as applicable | acceptance before expiry; no allocation until sale draft |

## Imports

| Form | Inputs | Validation / behavior |
|---|---|---|
| Import draft | stock/customer-specific, vehicle requirements, customer if applicable, fixed/estimated price, payment arrangement, agreement file | customer ID/address and signed import agreement before confirmation; no costs |
| Order approval | import/version, decision/reason | CEO |
| Purchase milestone | import, purchase date, vehicle details | verified required advance for customer import; create Incoming inventory |
| Bill of Lading approval | import, decision/date, notes | CEO; no BL upload requirement |
| Shipping / arrival / clearance | import, RoRo/container, actual milestone dates, branch, notes | valid sequence; no inspection or ETA tracking |
| Final price | import, approved final amount, reason | CEO; validate payment plan |
| Hold/resume/cancel/release | import, action, reason | CEO; financial settlement and allocation checks |
| Link sale/transfer | import, sale draft, eligible payment selectors, approval | CEO transfer approval; preserve stages and original references; atomic |
| Public tracking | IMP reference, phone, Turnstile/rate limit | sanitized active milestones only |

## Sales and payment arrangements

| Form | Inputs | Validation / behavior |
|---|---|---|
| Sale draft | customer, vehicle or reservation/import link, agreed selling price, optional Rep, payment arrangement | exclusive allocation; 24h expiry except linked import |
| Payment arrangement | price P, advance A if import, down payment D default 35m editable, agreed timing, final source customer/finance/both | A separate from D; A=0 local; required positive targets; A+D<=P; manually lower D for cheaper stock; final P-A-D calculated |
| Signed agreement | sale, signed agreement file, signed date, agreed final-balance due date | required before confirm; private upload; record the agreed date for overdue dashboard calculation |
| Sale decision/confirmation | sale version, approval/confirmation action | CEO approves Manager draft; arrival, ID/address, chassis, agreement, price, allocation, applicable commission policy and transfers |
| Draft/confirmed cancellation | sale, reason, approval | CEO for confirmed; settle finances before release; no completed cancellation |
| Price revision | sale, revised approved price, customer agreement evidence as applicable, reason, revised payment plan | CEO; preserve invoice versions; recalculate balances/commission; resolve excess |

## Payments, refunds and corrections

| Form | Inputs | Validation / behavior |
|---|---|---|
| Record payment | confirmed sale/customer import, stage advance/down/final, payer type, payer name/company conditional, amount, method, actual date, backdate reason, transaction ref, evidence, notes | applicable stage; customer advance/down; customer or finance final; positive amount within stage/overall limits; evidence required except cash optional; multiple installments |
| Verify/reject payment | PAY, decision, reason, cheque clearance confirmation conditional | CEO/Manager; Manager not own; atomic amount/allocation checks; REC derived; rejected retained |
| Financing details (proposed) | transaction, company name/reference, requested/approved amount, status, supporting document, notes | approval not receipt; no borrower repayment schedule; actual funds via payment form |
| Refund request/execution | original PAY, amount, reason, method, execution date, evidence | CEO; eligible refundable amount; cancel before execution with reason |
| Refund verification | REF, decision, evidence | CEO; executed funds only; voucher; net balance recalculation |
| Correction/reversal | original PAY, correction type, corrected details/amount effect, reason, evidence | CEO; append immutable event; no reversal after handover; avoid double counting |
| Payment statement | import/sale selector, generate/download | CEO/Manager; manual only; verified history, linked payments once, refunds/corrections and balance |

## Handovers

| Form | Inputs | Validation / behavior |
|---|---|---|
| Prepare handover | sale, actual delivery date/time when known, branch, collector name/ID/phone/relationship, mileage | confirmed sale; SSP branch only; no outstanding exception |
| Checklist | keys/spare, registration, invoice, agreement, payment receipts/evidence, import clearance, warranty, manual, accessories, customer acknowledgement; applicability | required items completed; no signed acknowledgement upload |
| Review | attempt/version, decision/reason | CEO/Manager; return rejected to preparation |
| Finalization approval | attempt/version, decision/reason | CEO if Manager finalizes |
| Finalize | attempt/version, actual date/time, final acknowledgement | CEO/authorized Manager; atomic recheck full verified settlement, all required stages, documents, arrival and approvals; no CEO bypass |
| Cancel incomplete attempt | attempt, reason | CEO; retain history; no completed reversal |

## Commissions

| Form | Inputs | Validation / behavior |
|---|---|---|
| Policy version | effective date, flat bracket boundaries/rates | CEO; nonoverlap/coverage; no assumed rates; whole approved price basis |
| Assign Representative | sale, Rep selector, audit reason | CEO/Manager before handover; capture a CEO policy effective on the original confirmation date if none was retained, then preserve it |
| Inactive entitlement | commission, decision/reason | CEO |
| Payout approval | commission, full per-sale amount, approval | CEO; earned only after settlement and handover |
| Record/verify payout | COM, amount, date, method/evidence, decision/reason | CEO/Manager; Manager not own; retain history |
| Recovery/offset | verified payout, correction amount, reason, evidence, authorization | CEO explicitly authorizes a commission correction; preserve original payout and audit history. Future offset authorization is separate. |
| Representative recovery repayment | authorized recovery, amount, date, method, transaction reference, evidence, verification decision/reason | CEO records and verifies; preserve rejected and verified history; future payout offsets are separate. |

## Website, documents and operations

| Form | Inputs | Validation / behavior |
|---|---|---|
| CMS content revision | page/section, title/body/media, draft/publish action | revision history; precise delegation open |
| Testimonial | name/display text, consent evidence, visibility | consent required |
| Privacy/terms revision | text, version, publish | CEO |
| Shared PDF settings (proposed) | company identity, official branding, bank instructions, signatory, approved terms | CEO-approved values; snapshot at issue; not public sensitive records |
| Generate transactional PDF | approved/eligible source, variant if applicable | six types; role checks and version preservation; statement manual |
| Dashboard/table filters | date range, period, status, search, sort, page | authorized data only; bounded pagination; no report exports |
| Notification actions | read/archive, record link | recipient only, authorized target |
| Backup restore authorization | backup identifier, reason, approval | CEO authorizes destructive operation; operator isolated restore first |

## Cross-form acceptance tests

Required/conditional fields, duplicate detection, forbidden role and direct API access, invalid lifecycle transition, stale record version, repeated submissions, file access, amount precision and concurrent changes. Test advance/down separation, 35m default and lower manual value, installments, flexible import timing, mixed settlement sources, transfer deduplication, cheque clearing, no Manager self-verification and no handover before exact full verified settlement. Exact physical schema and API payloads deferred; this catalogue is not a claim of implemented forms.

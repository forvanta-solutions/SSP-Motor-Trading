# Customer-facing PDF specifications

Six approved types only. One shared A4 letterhead and dynamic template per type. Examples are illustrative; legal/tax wording, official logo, company registration/contact/bank details and signatories require approval before use.

| Type | Variant | Reference | Trigger |
|---|---|---|---|
| Vehicle Quotation | Local / import | QUO | Approved quotation; manual issue |
| Vehicle Agreement | Sale / import | SAL / IMP | Before respective confirmation; signed separately |
| Customer Payment Statement | Partial / full / refund or correction history | SAL / IMP | CEO/Manager manual generation and download only |
| Sales Invoice | Original / revised | INV | Sale confirmation or approved revision |
| Vehicle Handover Acknowledgement | Completed | HND | Successful handover |
| Refund Voucher | Verified refund | REF | Verified refund |

## Shared requirements

Company identity, approved letterhead, document title, reference, issue date, customer/vehicle identifiers where applicable, LKR amounts, applicable terms and signatures. Use document-specific safe field projection, access controls, historical snapshots and audit. Preserve immutable issued versions, generation time, source record/version and actor. No extra reference counter. Do not change historical PDFs when live data changes. Proposed implementation: server-compatible PDF library, embedded approved fonts, private R2 storage, authenticated download, deterministic rounding, page breaks and repeated table headers. Legal review before replacing statutory receipts or adjustment documents.

## 1. Vehicle Quotation

Customer and QUO reference; vehicle make/model/grade/year/color/specifications; local vehicle reference or import requirements; fixed or estimated quoted price for import, fixed local offer; validity; warranty, delivery estimate, bank instructions and approved terms; advance (import only), separate agreed down payment, timing, final balance and planned payer source; optional company/customer signature areas. Does not allocate stock. New revision requires approval before issue.

## 2. Vehicle Agreement

IMP or SAL reference, company/customer identity and address, vehicle specifics, fixed/estimated import price or final sale price, signed terms, advance/down/final amounts and timing, settlement source, delivery/warranty/cancellation/refund obligations and mandatory full verified settlement before handover. Import variant specifies advance before purchase; sale variant includes chassis, registration where applicable and linked import/payments credited once. Same template system, separate signed records at both stages where required. Do not invent legal clauses.

## 3. Customer Payment Statement

Manual generation/download by CEO/Manager, no automatic PDF/email. Snapshot date/time, customer, vehicle, active transaction and linked import/sale reference, approved price, agreed stage targets, timing/deadline before handover where applicable. Show chronological verified transactions with date, PAY/REC or REF, stage, payer (customer or finance company), amount and relevant correction/refund details. Transferred payments appear once. Pending/rejected excluded from received totals; any separately displayed pending information must be clearly marked. Show gross verified receipts, verified refunds and monetary correction/reversal effects once, net receipts, stage totals/remaining, outstanding or excess, status. Nonfinancial correction changes description only. No separate advance/down/final confirmation, outstanding balance statement or correction PDF.

Illustrative import with LKR 50,000,000 price:

| Date | Stage | Payer | Receipt | LKR |
|---|---|---|---|---:|
| 01 Dec 2026 | Advance | Customer | REC-2026-000001 | 500,000 |
| 03 Dec 2026 | Down | Customer | REC-2026-000002 | 20,000,000 |
| 05 Dec 2026 | Down | Customer | REC-2026-000003 | 15,000,000 |
| 07 Dec 2026 | Final | Customer | REC-2026-000004 | 4,500,000 |
| 08 Dec 2026 | Final | Example Finance | REC-2026-000005 | 10,000,000 |

After third payment: net 35,500,000, outstanding 14,500,000. After fifth: net 50,000,000, outstanding zero; all stages satisfied. Statement is not itself handover authorization. Local sale: no advance. Vehicle below default: manually lower down payment. No borrower loan schedule.

## 4. Sales Invoice

INV and SAL reference, issue date, customer, vehicle/chassis/registration, final approved selling price and invoice total, revision/version. Invoice establishes payable amount, not receipt. On CEO-approved price revision preserve original and issue new version with same reference, previous/new price and reason as appropriate; recalculate arrangements and balances separately. No discounts/charges/costs. No separate adjustment PDF; legal/tax requirements must be verified before production.

## 5. Vehicle Handover Acknowledgement

HND derived from SAL, actual delivery date/time and SSP branch, customer/collector name/ID/phone/relationship as applicable, vehicle/chassis/registration/mileage, checklist of applicable keys, documents and accessories, acknowledgement and signature areas. Confirm full verified settlement; no approved outstanding balance or post-handover deadline. Generate only after successful finalization; no signed acknowledgement upload requirement.

## 6. Refund Voucher

REF reference, customer, sale/import and original payment reference, verified refund date/amount/method, approved reason and authorized signature. Generate after CEO verification of executed refund with evidence. Preserve original payment; statement includes refund without duplicate effect. No voucher for pending/refused refund.

## Acceptance criteria

All six render on A4 with consistent approved branding, readable multipage tables and correct LKR values. Test local/import variants, partial/full/mixed-payer settlement, multiple installments, transferred payment deduplication, refunds and nonfinancial/monetary corrections, invoice revisions, completed handover only, unauthorized access and immutable history. Sample transactions fictional. Official branding and statutory requirements remain open.

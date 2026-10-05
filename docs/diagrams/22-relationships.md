# Conceptual business relationships

This ER diagram is a proposed conceptual model, not an approved physical schema. Import and sale payment associations are historical allocations; one active allocation per payment, one successful handover per sale.

```mermaid
erDiagram
 CUSTOMER ||--o{ ENQUIRY : linked_to
 CUSTOMER ||--o{ QUOTATION : receives
 CUSTOMER ||--o{ RESERVATION : makes
 CUSTOMER ||--o{ SALE : buys
 CUSTOMER o|--o{ IMPORT_ORDER : requests
 VEHICLE o|--o{ IMPORT_ORDER : sourced_by
 VEHICLE ||--o{ RESERVATION : reserved_in
 VEHICLE ||--o{ SALE : sold_in
 RESERVATION o|--o| SALE : converts_to
 QUOTATION o|--o| SALE : converts_to
 QUOTATION o|--o| IMPORT_ORDER : converts_to
 IMPORT_ORDER o|--o{ SALE : linked_to
 SALE ||--o{ INVOICE_VERSION : billed_by
 SALE ||--o{ HANDOVER_ATTEMPT : delivered_by
 IMPORT_ORDER o|--o| PAYMENT_ARRANGEMENT : initially_agrees
 SALE o|--o| PAYMENT_ARRANGEMENT : uses
 PAYMENT_ARRANGEMENT ||--|{ PAYMENT_STAGE : specifies
 PAYMENT_STAGE ||--o{ PAYMENT : classifies
 SALE ||--o{ FINANCING_RECORD : may_have
 IMPORT_ORDER o|--o{ FINANCING_RECORD : may_initiate
 FINANCING_RECORD o|--o{ PAYMENT : funds
 PAYMENT ||--|{ PAYMENT_ALLOCATION : allocated_through
 SALE o|--o{ PAYMENT_ALLOCATION : receives
 IMPORT_ORDER o|--o{ PAYMENT_ALLOCATION : receives
 PAYMENT ||--o| RECEIPT_REFERENCE : identifies
 PAYMENT ||--o{ REFUND : refunded_by
 PAYMENT ||--o{ PAYMENT_CORRECTION : corrected_by
 REPRESENTATIVE o|--o{ SALE : assigned_to
 SALE ||--o{ COMMISSION : earns
 COMMISSION_POLICY ||--o{ COMMISSION : calculates
 COMMISSION ||--o{ COMMISSION_PAYOUT : settlement_history
```

Proposed conceptual payment arrangement: advance target (import only), separate down payment target, final balance and timing/source; preserve arrangement history and reconcile on transfer or price revision. Payment records retain stage and payer. A financing approval is not a payment. Exact cardinalities, constraints and physical tables remain subject to design review.

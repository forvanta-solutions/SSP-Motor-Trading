# Final customer document catalogue

Six document types only. Import and local quotation variants share one template; import and sale agreements remain separately signed stages. Payment statement is manual.

```mermaid
flowchart TD
 A[Shared SSP letterhead and document settings] --> B[Authorized PDF generation service]
 B --> Q[Vehicle Quotation QUO]
 B --> AG[Vehicle Agreement IMP or SAL]
 B --> PS[Customer Payment Statement IMP or SAL]
 B --> I[Sales Invoice INV with versions]
 B --> H[Handover Acknowledgement HND]
 B --> R[Refund Voucher REF]
 Q --> V[Preserve issued versions where applicable]
 AG --> V
 PS --> V
 I --> V
 H --> V
 R --> V
 V --> D[Authorized download or applicable manual delivery]
```

Quotation and agreement show the required advance (customer imports only), separate down payment, timing and planned final settlement source. Payment statements show verified installments by stage and payer, refunds, corrections and net balance; transferred payments appear once. Handover acknowledgement confirms full settlement, without any outstanding-balance exception. Sales Invoice and Refund Voucher remain unchanged in scope.

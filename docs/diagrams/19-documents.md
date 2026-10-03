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

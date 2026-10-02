# Exclusive vehicle allocation

Database-enforced atomic allocation is mandatory. This is a conceptual state model, not final schema.

```mermaid
stateDiagram-v2
 [*] --> Unallocated
 Unallocated --> Reserved: Immediate reservation
 Unallocated --> SaleDraft: Direct sale
 Unallocated --> ImportAllocated: Customer-specific purchase
 Reserved --> Unallocated: Cancel or expire
 Reserved --> SaleDraft: Atomic conversion
 ImportAllocated --> LinkedSaleDraft: Create linked sale
 SaleDraft --> Unallocated: Eligible cancel or expire
 LinkedSaleDraft --> ImportAllocated: Cancellation retains import allocation
 SaleDraft --> Confirmed: Required approvals and documents
 LinkedSaleDraft --> ConfirmedImportSale: Required approvals and transfer
 Confirmed --> Sold: Full verified payment
 ConfirmedImportSale --> Sold: Full verified payment
 Confirmed --> HandedOver: Approved outstanding balance
 ConfirmedImportSale --> HandedOver: Approved outstanding balance
 Sold --> HandedOver: Finalize handover
 Confirmed --> SettlementPending: CEO cancels
 ConfirmedImportSale --> SettlementPending: CEO cancels
 Sold --> SettlementPending: Eligible CEO cancellation before handover
 SettlementPending --> Unallocated: Settlement and eligible release
 SettlementPending --> ImportAllocated: Retain linked import allocation
 ImportAllocated --> Unallocated: CEO-approved release after settlement
 HandedOver --> [*]
```

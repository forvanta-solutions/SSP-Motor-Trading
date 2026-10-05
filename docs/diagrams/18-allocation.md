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
 Sold --> Confirmed: Balance reopens on ordinary sale
 Sold --> ConfirmedImportSale: Balance reopens on linked import sale
 Sold --> HandedOver: Atomic finalization with full settlement recheck
 Confirmed --> SettlementPending: CEO cancels
 ConfirmedImportSale --> SettlementPending: CEO cancels
 Sold --> SettlementPending: Eligible CEO cancellation before handover
 SettlementPending --> Unallocated: Settlement and eligible release
 SettlementPending --> ImportAllocated: Retain linked import allocation
 ImportAllocated --> Unallocated: CEO-approved release after settlement
 HandedOver --> [*]
```

The return from Sold preserves the original sale channel and exclusive allocation; it must not release the vehicle. Financial eligibility also requires all applicable payment stages to be satisfied.

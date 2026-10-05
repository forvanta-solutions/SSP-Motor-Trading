# Payment status and handover eligibility

Conceptual financial eligibility model, separate from sale lifecycle. Fully paid requires exact net verified settlement and completion of applicable required stages. No handover override. Pending or rejected payments and financing approval do not count.

```mermaid
stateDiagram-v2
[*] --> Unpaid
 Unpaid --> PartiallyPaid: First verified payment below price
 Unpaid --> FullyPaid: Full verified settlement and stages complete
 PartiallyPaid --> PartiallyPaid: Additional verified installment below price
 PartiallyPaid --> FullyPaid: Full verified settlement and stages complete
 PartiallyPaid --> Unpaid: Net verified payments become zero
 FullyPaid --> PartiallyPaid: Refund or reversal or price revision reopens balance
 FullyPaid --> Unpaid: Net verified payments become zero
 FullyPaid --> HandoverEligible: All other handover conditions satisfied
 HandoverEligible --> PartiallyPaid: Balance reopens
 HandoverEligible --> Unpaid: Net verified payments become zero
 HandoverEligible --> FullyPaid: Other handover condition no longer valid
 HandoverEligible --> Completed: Atomic final settlement recheck and handover
 Completed --> [*]
```

# Sale cancellations and invoice revisions

Completed sales cannot be cancelled. Revised invoices retain the original reference and immutable version history, subject to legal review.

```mermaid
flowchart TD
 A[Sale] --> B{State and requested action}
 B -->|Draft cancellation| C[CEO or Manager records reason]
 C --> D[Release allocation unless customer import allocation must remain]
 B -->|Confirmed cancellation| E[CEO authorizes with reason]
 E --> F[Cancellation pending and allocation retained]
 F --> G[Resolve financial settlement]
 G --> D
 D --> H[Cancelled history retained]
 B -->|Completed cancellation request| X[Reject]
 B -->|Confirmed price revision| P[Request new agreed price]
 P --> Q{CEO approves?}
 Q -->|No| R[Keep current invoice]
 Q -->|Yes| PLAN[Validate revised payment arrangement and customer agreement as applicable]
 PLAN --> S[Preserve original invoice and issue revised version]
 S --> T[Recalculate balance and commission using original policy]
 T --> RECHECK[Re-evaluate financial eligibility and block handover if no longer eligible]
 RECHECK --> U{Excess verified payment?}
 U -->|Yes| V[Authorized refund settlement]
 U -->|No| W[Continue payment workflow until full settlement]
 V --> W
```

# Payment recording and verification

PAY independent, REC derived. Multiple installments per stage; CEO or Manager records payments, Manager cannot verify own. No bank accounting. Statement PDF manual, not auto-emailed.

```mermaid
flowchart TD
A[Confirmed sale or customer import] --> B[Select applicable payment stage]
 B --> C{Stage}
 C -->|Advance| D[Customer import only]
 C -->|Down payment| E[Customer down payment]
 C -->|Final balance| F[Customer or finance company or both through separate records]
 D --> G[Record payer, amount, method, date and evidence]
 E --> G
 F --> G
 G --> H{Valid stage, allocation and amount?}
 H -->|No| X[Reject submission]
 H -->|Yes| I[Pending verification]
 I --> J{Eligible verifier decision}
 J -->|Reject| K[Retain rejected record; new payment if needed]
 J -->|Verify| L{Cheque?}
 L -->|Yes| M{Funds cleared?}
 M -->|No| I
 M -->|Yes| N[Atomically recheck limits and verify]
 L -->|No| N
 N --> O[Derive REC and update stage totals and net verified balance]
 O --> P[Refresh dashboards]
 O --> Q{Statement requested?}
 Q -->|Yes| R[CEO or Manager manually generates PDF]
 Q -->|No| S[Continue operations]
 O --> T{Confirmed sale with all required stages and full settlement?}
 T -->|No| S
 T -->|Yes| U[Mark sold and financially eligible for handover]
 S -->|Further installment required| B
```

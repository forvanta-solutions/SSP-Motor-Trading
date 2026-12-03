# Representative commissions and payouts

CEO-configured flat brackets apply to final approved selling price; no below-cost condition. Historical policy is preserved.

```mermaid
flowchart TD
 A[CEO or Manager assigns or changes Representative before handover with audit reason] --> B[Confirm sale or assign later]
 B --> C[Capture CEO policy effective at original confirmation date, including later assignment]
 C --> D[Calculate estimated commission]
 D --> E{Full verified payment AND completed handover?}
 E -->|No| F[Remain estimated]
 F -->|Payment or handover changes| E
 E -->|Yes| G{Inactive Representative requires approval?}
 G -->|Yes| H{CEO preserves entitlement?}
 H -->|No| I[Not earned]
 H -->|Yes| J[Mark earned]
 G -->|No| J
 J --> K[CEO approves full payout per sale]
 K --> L[CEO or Manager records payout and evidence]
 L --> M{Eligible verifier confirms payment?}
 M -->|No| N[Retain pending or rejected record]
 M -->|Yes| O[Commission settled]
 D -->|Authorized sale price change| P[Recalculate using original policy]
 P --> E
 O --> R[CEO explicitly authorizes commission correction with reason and evidence]
 R --> S[Record recoverable amount without changing verified payout]
 S --> U[CEO records Representative repayment and evidence]
 U --> V{CEO verifies received funds?}
 V -->|Yes| W[Reduce outstanding recoverable amount]
 V -->|No| X[Retain pending or rejected repayment]
 S -.-> T[Future payout offset requires separate CEO authorization]
```

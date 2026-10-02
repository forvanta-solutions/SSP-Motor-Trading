# Payment recording and verification

Customer payments only; no bank account balances or accounting. PAY independent, REC derived. Statement PDF is manual, not auto-emailed.

```mermaid
flowchart TD
 A[Confirmed sale or customer import] --> B[CEO or Manager records payment]
 B --> C[Validate amount, method, date, evidence and allocation]
 C --> D{Valid and within outstanding balance?}
 D -->|No| E[Reject submission]
 D -->|Yes| F[Pending verification]
 F --> G{Eligible CEO or Manager verifies?}
 G -->|Reject| H[Retain rejected record and create new payment if needed]
 G -->|Verify| I{Cheque?}
 I -->|Yes| J[Confirm funds cleared]
 I -->|No| K[Mark verified]
 J --> K
 K --> L[Derive REC reference and update balance]
 L --> M[Refresh dashboards and evaluate eligibility]
 L --> N{Statement requested?}
 N -->|Yes| O[CEO or Manager manually generates PDF]
 N -->|No| P[Continue operations]
 M --> Q{Sale fully paid?}
 Q -->|Yes| R[Mark vehicle sold if not already handed over]
 Q -->|No| P
```

# Shared approval pattern

Approval authority varies by module. CEO can self-approve unless independent verification is required. Managers cannot verify their own payments or payouts. No approval, including CEO approval, can waive full verified settlement before handover.

```mermaid
flowchart TD
 A[Create request with record version] --> B[Submit for approval]
 B --> C{Authorized reviewer?}
 C -->|No| X[Deny access]
 C -->|Yes| D{Decision}
 D -->|Reject| E[Record rejection and reason where required]
 E --> F[Revise and resubmit]
 F --> B
 D -->|Approve| G[Record actor, date and approved version]
 G --> H{Material change before execution?}
 H -->|Yes| B
 H -->|No| K{Mandatory business conditions satisfied?}
 K -->|No| L[Block execution]
 K -->|Yes| I[Execute authorized transition]
 I --> J[Audit and applicable notification]
```

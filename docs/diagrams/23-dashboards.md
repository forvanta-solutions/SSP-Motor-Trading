# Role dashboards and analytics

No dedicated reporting pages, report exports or profit metrics. Dashboard data is authorization-filtered.

```mermaid
flowchart TD
 A[Inventory and reservations] --> F[Shared authorized dashboard services]
 B[Customers and engagement] --> F
 C[Imports and sales] --> F
 D[Payments and refunds] --> F
 E[Commissions and handovers] --> F
 G[Accounts and security] --> F
 F --> AD[Admin technical metrics and non-sensitive summaries]
 F --> CEO[CEO business and financial metrics]
 F --> M[Manager authorized operational and financial metrics]
 F --> S[Staff operational metrics]
 F --> R[Representative own metrics and shared leaderboard ranked by corrected earned commission]
 AD --> X[Authorized filtered operational records]
 CEO --> X
 M --> X
 S --> X
 R --> X
```

Retain existing verified payments, outstanding and overdue balances before handover. Remove outstanding-balance handover exceptions. Proposed additional CEO/Manager indicators (not confirmed): advance received, down payment received/pending, finance settlement pending and fully paid vehicles awaiting handover.

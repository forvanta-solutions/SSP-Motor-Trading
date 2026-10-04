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
 F --> R[Representative own metrics and shared leaderboard]
 AD --> X[Authorized filtered operational records]
 CEO --> X
 M --> X
 S --> X
 R --> X
```

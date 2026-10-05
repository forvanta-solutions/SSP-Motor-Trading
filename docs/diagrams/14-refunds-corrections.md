# Refunds and payment corrections

CEO only. No payment reversal after completed handover; payment corrections appear in the consolidated statement.

```mermaid
flowchart TD
 A[Verified payment requires action] --> B{Action type}
 B -->|Refund| C[CEO creates and approves refund]
 C --> D[Execute refund and record evidence]
 D --> E[CEO verifies refund]
 E --> F[Issue separate REF voucher]
 C -->|Cancel before execution| G[Cancel request with reason]
 B -->|Correction or reversal| H{Completed handover and reversal requested?}
 H -->|Yes| X[Reject reversal]
 H -->|No| I[CEO authorizes eligible correction with reason and evidence]
 I --> J[Append correction or reversal record]
 F --> K[Update balances and applicable revenue without double counting]
 J --> K
 K --> L[Reflect in manual Customer Payment Statement]
 K --> M[Flag commission for review if applicable]
 K --> N{Before handover and eligibility lost?}
 N -->|Yes| O[Block handover; retain sale allocation and return to payment workflow]
 N -->|No| P[Retain valid lifecycle state]
```

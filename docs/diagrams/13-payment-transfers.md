# Import payment allocation transfer

Original payment and receipt references, payment stage and payer details never change; no duplicate income. Transfer all eligible verified import payments before sale confirmation, including any down payment installments already received.

```mermaid
flowchart TD
 A[Verified payment allocated to customer import] --> B[Create linked sale draft]
 B --> C[Select eligible original payments]
 C --> D{CEO approves transfer?}
 D -->|No| E[Keep import allocation]
 D -->|Yes| F[Atomically transfer allocation to linked sale]
 F --> G[Preserve PAY and REC, stage, payer and verification history]
 G --> H[Reconcile stage totals and balances without double counting]
 H --> I[Count original payment once in dashboards and statements]
 I --> J[Confirm sale when other requirements satisfied]
```

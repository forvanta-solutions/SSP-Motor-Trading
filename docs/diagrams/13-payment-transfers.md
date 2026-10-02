# Import payment allocation transfer

Original payment and receipt references never change; no duplicate income.

```mermaid
flowchart TD
 A[Verified payment allocated to customer import] --> B[Create linked sale draft]
 B --> C[Select eligible original payments]
 C --> D{CEO approves transfer?}
 D -->|No| E[Keep import allocation]
 D -->|Yes| F[Atomically transfer allocation to linked sale]
 F --> G[Preserve PAY and derived REC reference]
 G --> H[Update import and sale outstanding balances]
 H --> I[Count original payment once in dashboards and statements]
 I --> J[Confirm sale when other requirements satisfied]
```

# Sales lifecycle

One vehicle per sale. No discount or additional-charge fields. Incoming drafts allowed, confirmation requires branch arrival and customs clearance when applicable.

```mermaid
flowchart TD
 A[Direct sale] --> D[Create SAL draft]
 B[Reservation conversion at latest approved price] --> D
 C[Linked customer import at approved final price] --> D
 D --> L[Acquire or transfer exclusive allocation]
 L --> P[Agree selling price and optional Representative]
 P --> PLAN[Validate advance if applicable, down payment and settlement plan]
 PLAN --> N{Price changed from approved basis?}
 N -->|Yes| PA{CEO approves price?}
 PA -->|No| P
 N -->|No| M{Manager created?}
 PA -->|Yes| M
 M -->|Yes| CA{CEO approves sale?}
 CA -->|Reject| P
 CA -->|Approve| V[Validate confirmation requirements]
 M -->|No| V
 V --> DOC[Check active customer, ID, address, chassis, arrival, signed agreement and commission policy if assigned]
 DOC --> T{Import payments need transfer?}
 T -->|Yes| TR[CEO authorizes transfer]
 T -->|No| S[CEO or Manager confirms sale]
 TR --> S
 S --> INV[Issue Sales Invoice]
 INV --> PAY[Payment verification workflow]
 PAY --> FULL{Required stages verified and full price received?}
 FULL -->|No| PAY
 FULL -->|Yes| H[Handover workflow]
 H --> DONE[Completed sale]
 D -->|Ordinary draft expires after 24 hours| EX[Expire and release allocation]
 D -->|Customer import draft| KEEP[No automatic expiry]
 KEEP --> P
```

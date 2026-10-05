# Vehicle import workflow

No acquisition costs, customs expenses, inspection or ETA tracking. Delivery estimates may appear on customer documents.

```mermaid
flowchart TD
 A[Create IMP draft] --> B{Import type}
 B -->|Company stock| C[Record vehicle requirements without customer]
 B -->|Customer-specific| D[Registered customer and agreed fixed or estimated price]
 D --> PLAN[Agree advance, separate down payment and flexible timing]
 PLAN --> E[Signed import agreement and customer ID requirements]
 C --> F{CEO approves?}
 E --> F
 F -->|Reject| A
 F -->|Approve| G[Confirm order]
 G --> H{Customer-specific?}
 H -->|Yes| I[Record and verify advance installments]
 I --> AV{Required advance fully verified?}
 AV -->|No| I
 G -.-> DP[Collect and verify down payment at agreed time for customer imports only]
 DP -.-> U
 H -->|No| J[Purchase vehicle]
 AV -->|Yes| J
 J --> K[Create Incoming VEH inventory]
 K --> L[CEO approves Bill of Lading]
 L --> M[Shipped by RoRo or container]
 M --> N[Arrived in Sri Lanka]
 N --> O[Customs clearance]
 O --> ARR[Record branch arrival when achieved]
 ARR --> P{Import type}
 P -->|Company stock| Q[Complete import and release stock when ready]
 Q --> R[Approve price before listing or reservation]
 P -->|Customer-specific| S[CEO finalizes price if estimated]
 S --> T[CEO or Manager creates linked sale and revalidates payment arrangement]
 T --> U[CEO approves transfer of original payments before sale confirmation]
 U --> V[Confirm sale and verify remaining required stages]
 V --> FULL{Full verified settlement and required stages complete?}
 FULL -->|No| V
 FULL -->|Yes| HAND[Complete authorized handover]
 HAND --> W[Complete customer import and disable tracking]
```

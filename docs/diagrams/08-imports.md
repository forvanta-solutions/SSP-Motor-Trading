# Vehicle import workflow

No acquisition costs, customs expenses, inspection or ETA tracking. Delivery estimates may appear on customer documents.

```mermaid
flowchart TD
 A[Create IMP draft] --> B{Import type}
 B -->|Company stock| C[Record vehicle requirements without customer]
 B -->|Customer-specific| D[Registered customer and agreed fixed or estimated price]
 D --> E[Signed import agreement and customer ID requirements]
 C --> F{CEO approves?}
 E --> F
 F -->|Reject| A
 F -->|Approve| G[Confirm order]
 G --> H{Customer-specific?}
 H -->|Yes| I[Record and verify required advance]
 H -->|No| J[Purchase vehicle]
 I --> J
 J --> K[Create Incoming VEH inventory]
 K --> L[CEO approves Bill of Lading]
 L --> M[Shipped by RoRo or container]
 M --> N[Arrived in Sri Lanka]
 N --> O[Customs clearance]
 O --> P{Import type}
 P -->|Company stock| Q[Complete import and release stock when ready]
 Q --> R[Approve price before listing or reservation]
 P -->|Customer-specific| S[CEO finalizes price if estimated]
 S --> T[CEO or Manager creates linked sale]
 T --> U[CEO approves transfer of original payments before sale confirmation]
 U --> V[Sale and handover workflow]
 V --> W[Complete customer import and disable tracking]
```

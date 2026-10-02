# Selling price approval

Negotiated sale price is proposed to be transaction-specific; public listing price is not automatically changed.

```mermaid
flowchart TD
 A[Vehicle needs price] --> B{Actor}
 B -->|CEO| C[Set approved price]
 B -->|Manager| D[Propose price]
 D --> E{CEO decision}
 E -->|Reject| D
 E -->|Approve| C
 C --> F[Retain price history]
 F --> G[Use latest approved price in direct or reservation sale]
 G --> H{Negotiated price requested?}
 H -->|No| J[Agreed selling price]
 H -->|Yes| I{CEO approves negotiated price?}
 I -->|No| G
 I -->|Yes| J
 J --> K[Use agreed price for invoice]
```

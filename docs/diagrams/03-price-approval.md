# Selling price approval

A negotiated selling price applies to the specific transaction and requires CEO approval. Approval leaves the vehicle's public listing price unchanged.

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
 J --> V{Payment arrangement valid at agreed price?}
 V -->|No| R[Revise agreed payment arrangement and obtain required approvals]
 R --> V
 V -->|Yes| K[Use agreed price for invoice]
```

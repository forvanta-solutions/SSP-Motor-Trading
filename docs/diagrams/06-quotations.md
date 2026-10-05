# Quotation lifecycle

One PDF template for local and import offers. No inventory allocation.

```mermaid
flowchart TD
 A[CEO Manager or Staff creates quotation] --> B[Select registered customer and vehicle or specifications]
 B --> C[Set quoted price and expiry]
 C --> P[Set advance if import, separate down payment and final settlement plan]
 P --> D{CEO or Manager approves?}
 D -->|Reject| A
 D -->|Approve| E[Generate Vehicle Quotation PDF]
 E --> F[Issue manually]
 F --> G{Customer accepts before expiry?}
 G -->|Yes| H[Record acceptance]
 G -->|No| I[Expire or cancel]
 H --> J{Conversion target}
 J -->|Sale| K[Create sale draft with allocation checks]
 J -->|Import| L[Create customer import draft]
 E -->|Price or payment arrangement revision| M[Create revision]
 M --> C
 I -->|Renew| M
```

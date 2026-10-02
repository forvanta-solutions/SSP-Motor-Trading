# Reservation lifecycle

No deposits, no approval, no locked price. Expiry is a specific date and time.

```mermaid
flowchart TD
 A[CEO Manager or Staff selects customer and vehicle] --> B{Eligible stock and approved price?}
 B -->|No| X[Reject]
 B -->|Yes| C{Exclusive allocation available?}
 C -->|No| X
 C -->|Yes| D[Create RES and atomically lock vehicle]
 D --> E[Active reservation]
 E -->|CEO or Manager extends before expiry with reason| E
 E -->|24 hours before expiry| N[Notify internal recipients]
 N --> E
 E -->|Expired or cancelled with reason| F[Release vehicle]
 E -->|CEO or Manager converts| G[Read latest approved vehicle price]
 G --> H[Atomically transfer lock to sale draft]
 H --> I[Mark reservation converted]
 I --> J[Sale workflow]
 F --> K[New reservation required if needed]
```

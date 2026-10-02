# Handover workflow

HND derives from SAL. One successful handover per sale; previous attempts use internal UUIDs. No completed reversal.

```mermaid
flowchart TD
 A[Confirmed sale] --> B[CEO Manager or Staff prepares handover]
 B --> C[Collector details, mileage, documents and accessory checklist]
 C --> D[Submit for review]
 D --> E{CEO or Manager review}
 E -->|Reject with reason| B
 E -->|Approve| F{Outstanding balance?}
 F -->|Yes| G{CEO approves balance and repayment deadline?}
 G -->|No| H[Wait for payment or authorization]
 H --> F
 G -->|Yes| I{Manager finalizes?}
 F -->|No| I
 I -->|Yes| J{CEO finalization approval?}
 J -->|No| B
 J -->|Yes| K[Record actual delivery at SSP branch]
 I -->|No, CEO| K
 K --> L[Atomically finalize handover]
 L --> M[Sale completed and vehicle handed over]
 L --> N[Complete linked customer import and disable tracking]
 L --> O[Evaluate commission and retain approved receivable]
 L --> P[Generate Handover Acknowledgement PDF]
 B -->|CEO cancels incomplete attempt| Q[Retain cancelled attempt]
 Q --> B
```

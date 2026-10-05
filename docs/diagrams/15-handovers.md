# Handover workflow

HND derives from SAL. One successful handover per sale; previous attempts use internal UUIDs. Full verified settlement is mandatory with no CEO exception. No completed reversal.

```mermaid
flowchart TD
A[Confirmed sale] --> B[CEO Manager or Staff prepares handover]
 B --> C[Collector details, mileage, documents and accessory checklist]
 C --> D[Submit for review]
 D --> E{CEO or Manager review}
 E -->|Reject with reason| B
 E -->|Approve| F{Required stages verified and zero outstanding balance?}
 F -->|No| H[Block handover and await verified settlement]
 H --> F
 F -->|Yes| I{Manager finalizes?}
 I -->|Yes| J{CEO finalization approval?}
 J -->|No| B
 J -->|Yes| K[Recheck payment, approvals and documents immediately before delivery]
 I -->|No - CEO| K
 K --> L{All finalization conditions valid?}
 L -->|Payment not eligible| H
 L -->|Other condition missing| B
 L -->|Yes| M[Record delivery at SSP branch and atomically finalize with settlement guard]
 M --> N[Sale completed and vehicle handed over]
 M --> O[Complete linked customer import and disable tracking]
 M --> P[Evaluate commission eligibility]
 M --> Q[Generate Handover Acknowledgement PDF]
 B -->|CEO cancels incomplete attempt| R[Retain cancelled attempt]
 R --> B
```

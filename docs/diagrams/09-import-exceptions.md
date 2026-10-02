# Import holds, cancellation and tracking

CEO controls hold, resume, cancellation and release. No sensitive details or downloads in tracking.

```mermaid
flowchart TD
 A[Active import] --> B{CEO action}
 B -->|Hold| H[On hold]
 H -->|Resume| A
 B -->|Cancel before purchase| C[Resolve applicable refund]
 B -->|Cancel after purchase| D[Financial settlement and allocation decision]
 D --> E{CEO releases vehicle?}
 E -->|Yes| F[Release into general inventory]
 E -->|No| G[Retain allocation pending resolution]
 G --> D
 F --> C
 C --> Z[Cancelled history retained]
 T[Public tracking reference and phone] --> V{Valid and active tracking?}
 V -->|No| X[Generic unavailable response]
 V -->|Yes| Y[Show non-sensitive milestones and vehicle summary]
 H -.-> Y
 Y -->|Completion or revocation| X
```

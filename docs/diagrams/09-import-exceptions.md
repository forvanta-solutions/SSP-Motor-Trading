# Import holds, cancellation and tracking

CEO controls hold, resume, cancellation and release. A cancelled customer import retains its vehicle allocation until all applicable financial obligations are resolved and the CEO authorizes release. No sensitive details or downloads in tracking.

```mermaid
flowchart TD
 A[Active import] --> B{CEO action}
 B -->|Hold| H[On hold]
 H -->|Resume| A
 B -->|Cancel before purchase| C[Resolve applicable refund]
 B -->|Cancel after purchase| D{All applicable financial obligations resolved?}
 D -->|No| G[Retain allocation pending settlement or approval]
 D -->|Yes| E{CEO authorizes release?}
 E -->|Yes| F[Release into general inventory]
 E -->|No| G
 G -->|Recheck| D
 F --> Z
 C --> Z[Cancelled history retained]
 T[Public tracking reference and phone] --> V{Valid and active tracking?}
 V -->|No| X[Generic unavailable response]
 V -->|Yes| Y[Show non-sensitive milestones and vehicle summary]
 H -.-> Y
 Y -->|Completion or revocation| X
```

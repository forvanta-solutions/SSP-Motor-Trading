# Reference generation

11 independent counters, 13 visible reference types. All annual counters reset on 1 January Asia/Colombo; CUS never resets. Derived references retain parent year.

```mermaid
flowchart TD
 A[Create primary business record] --> B{Reference type}
 B -->|CUS| C[Continuous customer counter]
 B -->|Other independent type| D[Annual counter by type and year]
 D --> E[VEH RES IMP QUO SAL INV PAY REF COM ENQ]
 C --> F[Atomic next sequence]
 E --> F
 F --> G[Six-digit immutable unique reference]
 G --> H[Internal UUID remains primary key]
 P[PAY-2026-000042] -->|Verified| R[REC-2026-000042]
 S[SAL-2026-000015] -->|Handover| T[HND-2026-000015]
 R --> U[No separate counter]
 T --> U
```

# Finance company settlement

Final balance may be paid by customer, finance company or both, in multiple installments. SSP does not track customer repayments to the finance company. Financing fields and precise status transitions are proposed implementation details.

```mermaid
flowchart TD
A[Record financing request for final balance] --> B{Financing decision}
 B -->|Rejected| C[Revise settlement arrangement with customer]
 B -->|Approved| D[Record approved financing amount]
 D --> E[Await actual funds]
 C --> E
 E --> F[Record customer or finance company payment]
 F --> G{Payment verified?}
 G -->|No| E
 G -->|Yes| H[Update net verified payment totals]
 H --> I{All required stages complete and zero balance?}
 I -->|No| E
 I -->|Yes| J[Evaluate handover eligibility]
 J --> K[Handover workflow]
```

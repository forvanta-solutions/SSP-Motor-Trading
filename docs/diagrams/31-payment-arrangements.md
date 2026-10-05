# Payment arrangements

Confirmed: advance separate from down payment but both reduce selling price. Default down payment Rs. 35 million, editable; manually specify lower amount for cheaper vehicles. Multiple installments per stage. Proposed validation design below.

```mermaid
flowchart TD
A[Agree selling price] --> B{Customer-specific import?}
 B -->|Yes| C[Specify positive required advance and agreed down payment timing]
 B -->|No| D[Advance zero and not applicable]
 C --> E[Set required down payment, default Rs. 35 million editable]
 D --> E
 E --> F{Positive required amounts and advance plus down payment within price?}
 F -->|No| G[Manually revise arrangement]
 G --> F
 F -->|Yes| H[Calculate final balance as price minus advance minus down payment]
 H --> I{Final balance positive?}
 I -->|No| J[No further settlement required]
 I -->|Yes| K[Choose customer or finance company or combined settlement]
 J --> L[Record arrangement in quotation and agreement]
 K --> L
 L --> M[Revalidate on approved price revision]
```

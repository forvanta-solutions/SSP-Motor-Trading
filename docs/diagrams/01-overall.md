# Overall business workflow

Three acquisition channels converge on the sales workflow. Quotations and reservations are optional; customer-specific stock remains exclusively allocated.

```mermaid
flowchart TD
 A[Local acquisition] --> V[Register inventory VEH]
 B[Company stock import] --> I[CEO-approved import process]
 I --> V
 C[Customer-specific import enquiry] --> U[Register customer CUS]
 U --> Q[Optional import quotation]
 Q --> IA[Signed import agreement and CEO approval]
 IA --> AP[Verify required advance]
 AP --> CI[Purchase and import allocated vehicle]
 CI --> R[Clear customs and finalize import price]
 V --> P[Approve selling price]
 P --> W[Optional public listing]
 P --> CU[Register or select customer]
 W --> CU
 CU --> O{Optional quotation or reservation?}
 O -->|Quotation| QU[Approve quotation and record acceptance]
 O -->|Reservation| RE[Lock vehicle immediately]
 O -->|Neither| S[Create sale draft]
 QU --> S
 RE --> S
 R --> S
 S --> SA[Approve price and required sale approvals]
 SA --> AG[Signed sale agreement]
 AG --> TR{Linked import payments?}
 TR -->|Yes| T[CEO approves payment transfer]
 TR -->|No| SC[Confirm sale]
 T --> SC
 SC --> INV[Issue invoice]
 INV --> PAY[Record and verify payments]
 PAY --> F{Fully paid?}
 F -->|Yes| H[Handover review and authorization]
 F -->|No| G{CEO approves balance and deadline?}
 G -->|No| PAY
 G -->|Yes| H
 H --> DONE[Finalize handover]
 DONE --> END[Complete sale and linked customer import]
 END --> COMM[Evaluate commission eligibility]
 PAY -.-> DASH[Role dashboards]
 END -.-> DASH
 COMM -.-> DASH
```

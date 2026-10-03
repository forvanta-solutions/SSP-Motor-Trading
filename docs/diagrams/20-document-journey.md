# Documents through customer journey

No individual receipt PDF, separate adjustment document or payment correction PDF in the approved scope; legal numbering and statutory requirements remain to be verified.

```mermaid
flowchart TD
 A[Customer enquiry] --> B{Quotation needed?}
 B -->|Yes| Q[Vehicle Quotation]
 B -->|No| T{Import or local sale?}
 Q --> T
 T -->|Import| I[Vehicle Agreement import variant]
 I --> IP[Confirm import and verify advance]
 IP --> IM[Import and customs workflow]
 IM --> SA[Vehicle Agreement sale variant]
 T -->|Local| SA
 SA --> S[Confirm sale after required approvals]
 S --> INV[Sales Invoice]
 INV --> PAY[Verify payments]
 IP -.-> PS[Customer Payment Statement on demand]
 PAY -.-> PS
 PAY --> H[Authorized handover]
 H --> HA[Vehicle Handover Acknowledgement]
 INV -->|Approved price revision| REV[Revised Sales Invoice with history]
 PAY -->|Verified refund| REF[Refund Voucher]
 REF -.-> PS
 PAY -->|Authorized correction| COR[Append correction history]
 COR -.-> PS
```

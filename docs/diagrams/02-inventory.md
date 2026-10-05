# Inventory and publication

No costs, maintenance or profitability. Arrival, allocation and publication are separate dimensions.

```mermaid
flowchart TD
 A[CEO or Staff registers vehicle] --> B[Generate VEH reference]
 B --> C{At branch and cleared if imported?}
 C -->|No| D[Incoming]
 C -->|Yes| E[Available physical stock]
 D -->|Arrival and clearance| E
 D --> P{Approved selling price?}
 E --> P
 P -->|No| U[Keep unpublished and prevent reservation]
 U --> P
 P -->|Yes| X{Customer import allocation?}
 X -->|Yes| H[Keep private for linked sale]
 X -->|No| L{Publish?}
 L -->|Yes| PUB[Public catalogue with availability label]
 L -->|No| PRIV[Keep unpublished]
 PUB --> R[Eligible for reservation or sale draft]
 PRIV --> R
 R --> G[Confirm sale after arrival]
 G --> F[Full verified payment marks sold]
 F --> CHECK{Full settlement and handover conditions still valid?}
 CHECK -->|Yes| HAND[Handed over]
 CHECK -->|Balance reopens| G
 CHECK -->|Other condition missing| F
```

# Customer management and engagement

Public customers have no accounts. Sensitive ID access is restricted to CEO and Manager; Staff can submit.

```mermaid
flowchart TD
 A[Walk-in, call, website or WhatsApp enquiry] --> E[Shared enquiry inbox ENQ]
 E --> B[Review and record contact activity]
 B --> C{Existing customer?}
 C -->|Yes| D[Link existing customer]
 C -->|No| F[Register individual with unique phone and email and NIC or passport]
 F --> G{Duplicate?}
 G -->|Yes| D
 G -->|No| H[Generate CUS reference]
 H --> I[Customer record]
 D --> I
 I --> J[Optional quotation or reservation or import or sale]
 J --> K[Address and ID document required before confirmation]
 I --> L[Append notes and communications]
 I --> M{Archive requested?}
 M -->|Active transactions or balance| N[Reject archive]
 M -->|No active transactions or balance| O[CEO or Manager archives]
 O -->|CEO restore| I
```

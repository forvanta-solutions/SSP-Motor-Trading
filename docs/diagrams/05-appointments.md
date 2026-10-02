# Appointments and public import requests

Appointments do not reserve inventory. Public submissions require consent and spam protection.

```mermaid
flowchart TD
 A[Public form with privacy acknowledgement and Turnstile] --> B{Request type}
 B -->|General or vehicle enquiry| E[Shared enquiry inbox]
 B -->|Showroom or test drive| C[Proposed date and time]
 C --> D{CEO Manager or Staff decision}
 D -->|Confirm| F[Send confirmation email]
 D -->|Reject or reschedule| G[Record decision]
 F --> H[Appointment calendar and completion]
 B -->|Import request| I[Review vehicle requirements]
 I --> J{CEO or Staff converts?}
 J -->|Yes| K[Link or register customer]
 K --> L[Create draft import order]
 J -->|No| M[Close or follow up]
```

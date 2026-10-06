# Appointments and public import requests

Appointments do not reserve inventory. Public submissions require consent and spam protection. An authorized user sends confirmation email manually. Confirming an appointment does not send an email automatically.

```mermaid
flowchart TD
 A[Public form with privacy acknowledgement and Turnstile] --> B{Request type}
 B -->|General or vehicle enquiry| E[Shared enquiry inbox]
 B -->|Showroom or test drive| C[Proposed date and time]
 C --> D{CEO Manager or Staff decision}
 D -->|Confirm| P[Record confirmed appointment]
 D -->|Reject or reschedule| G[Record decision]
 P --> H[Appointment calendar and completion]
 P --> F[Authorized user manually sends confirmation email]
 B -->|Import request| I[Review vehicle requirements]
 I --> J{CEO or Staff converts?}
 J -->|Yes| K[Link or register customer]
 K --> L[Create draft import order]
 J -->|No| M[Close or follow up]
```

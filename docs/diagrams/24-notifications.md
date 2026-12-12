# Notifications and scheduled jobs

Persistent in-app notification centre, no Representative or import-progress notifications. Transactional email retries remain manual until production; reconcile uncertain provider outcomes before retry.

```mermaid
flowchart TD
 A[Business or security event] --> B{Notification rule}
 B -->|In-app event| C[Resolve eligible recipients]
 C --> D[Deduplicate by event and recipient]
 D --> E[Store unread notification]
 E --> F[Poll every 60 seconds while active]
 F --> G[Read or archive and open authorized record]
 B -->|Dashboard only| H[Refresh requires-attention indicators]
 B -->|Transactional email| I[Queue Brevo email]
 I --> J{Delivered?}
 J -->|Yes| K[Record delivery status]
 J -->|No or uncertain| L[Record status and reconcile provider outcome]
 L -->|Confirmed not accepted| M[Authorized manual retry]
 M --> I
 N[15-minute job] --> O[Reservation reminders and expiry, sale draft expiry]
 O --> A
 P[Daily cleanup] --> Q[Expire tokens and old notifications]
 R[Daily backup] --> S[Backup completion or failure alert]
```

Remove outstanding-balance handover authorization notifications. Retain handover review/finalization approval and payment verification notifications. No automatic payment statement generation or email; statement downloads remain manual.

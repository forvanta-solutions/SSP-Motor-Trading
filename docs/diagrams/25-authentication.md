# Account invitation and authentication

Five roles; Admin creates non-Admin accounts, one CEO. Fixed eight-hour sessions, MFA mandatory for Admin and CEO.

```mermaid
flowchart TD
 A[Admin invites non-Admin account] --> B[Email invitation valid 24 hours]
 B --> C{Valid unused invitation?}
 C -->|No| D[Admin resends or revokes]
 C -->|Yes| E[Set password and activate account]
 E --> F[Username and password login]
 F --> G{Credentials and account valid?}
 G -->|No| H[Rate limit and log failure]
 G -->|Yes| I{Admin or CEO?}
 I -->|Yes| J[TOTP setup or verification, or single-use recovery code]
 I -->|No| K[Create revocable fixed eight-hour session]
 J -->|Verified| K
 K --> L[Assigned role dashboard]
 L --> M[Server checks session and permissions on each protected request]
 M -->|Expired or revoked| F
 N[Forgot password] --> O[Email reset link valid one hour]
 O --> P[Reset password and revoke existing sessions]
 P --> F
```

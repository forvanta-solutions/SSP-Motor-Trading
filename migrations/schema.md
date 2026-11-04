**User Account**
| Field | Purpose |
|---|---|
| `id` | Unique UUID |
| `full_name` | User's display name |
| `username` | Unique login username |
| `email` | Unique email address |
| `password_hash` | Securely hashed password |
| `role` | One of the five roles |
| `is_active` | Enable or disable account |
| `must_change_password` | First-login password change |
| `session_version` | Session revocation mechanism |
| `created_by` | Admin who created the account |
| `created_at` | Account creation date |
| `updated_at` | Last modification date |
| `last_login_at` | Last successful login |
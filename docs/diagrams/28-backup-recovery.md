# Backup and disaster recovery

Daily database and incremental files, seven daily / twelve weekly / twelve monthly database retention slots, monthly offline backup. RPO 24h for accessible daily backups, RTO target 4h; account-level loss may exceed RPO.

```mermaid
flowchart TD
 A[Daily 3 AM Sri Lanka database export] --> C[Encrypt and store backup]
 B[Daily incremental media and documents] --> C
 C --> D[Verify checksums and recovery manifests]
 D --> E{Verification passed?}
 E -->|No| F[Alert operator and Admin]
 E -->|Yes| G[Apply retention policy]
 G --> H[Monthly encrypted offline copy]
 G --> I[Quarterly isolated restoration test]
 J[Production incident] --> K[Enable maintenance mode if needed]
 K --> L[Select D1 Time Travel or verified backup]
 L --> M{Destructive restoration?}
 M -->|Yes| N[CEO authorizes operator]
 M -->|No| O[Operator restores in isolated environment first]
 N --> O
 O --> P[Validate database and file consistency]
 P --> Q[Restore production as authorized]
 Q --> R[Smoke tests and resume operations]
```

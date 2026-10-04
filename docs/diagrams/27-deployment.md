# Development and deployment workflow

Fresh project; small commits, short feature branches, local merge after checks and manual deployment.

```mermaid
flowchart TD
 A[Inspect and preserve old repository] --> B[Initialize fresh project]
 B --> C[Feature branch]
 C --> D[Implement schema API UI and tests in small slices]
 D --> E[Run relevant checks and inspect staged changes]
 E -->|Fail| D
 E -->|Pass| F[Atomic Conventional Commit]
 F --> G[Merge locally after checks]
 G --> H[CI lint typecheck test and build]
 H --> I[Manual staging migrations and deployment]
 I --> J{Staging validation passes?}
 J -->|No| C
 J -->|Yes| K[Backup production before DB-changing release]
 K --> L[Apply versioned migrations]
 L --> M[Manual production deployment]
 M --> N{Smoke tests pass?}
 N -->|Yes| O[Tag release and update changelog]
 N -->|No| P[Worker rollback and separate DB recovery if required]
```

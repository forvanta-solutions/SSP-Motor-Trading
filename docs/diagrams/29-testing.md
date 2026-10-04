# Testing and production readiness

80% business logic coverage target, ten concurrent users; no large report export tests after reporting removal.

```mermaid
flowchart TD
 A[Implement feature] --> B[Unit tests and financial boundaries]
 B --> C[Integration and D1 migration tests]
 C --> D[API authorization and concurrency tests]
 D --> E[Playwright critical workflows]
 E --> F{Checks pass?}
 F -->|No| A
 F -->|Yes| G[Staging performance and browser validation]
 G --> H[Security and recovery checks]
 H --> I[Developer validation and role training]
 I --> J[Limited internal pilot]
 J --> K{CEO business and operator technical approval?}
 K -->|No| A
 K -->|Yes| L[Full production launch]
 L --> M[Daily operational review for two weeks]
 M --> N[Monthly maintenance]
```

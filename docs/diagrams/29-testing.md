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

Mandatory payment tests: separate advance and down payment; editable Rs. 35 million default and manual lower amount; combined targets within price; multiple installments; flexible import timing; mixed final settlement sources; no duplicate import transfer; cleared cheque verification; no concurrent overpayment; manager self-verification blocked; finance approval alone never qualifies; refund/reversal/price revision reopens pre-handover eligibility; atomic finalization rejects stale approvals or nonzero balance even for CEO. Test exact zero and currency precision boundaries.

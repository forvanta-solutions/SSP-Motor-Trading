# SSP Motor Trading — Mermaid diagrams

Copy `docs/diagrams/` into the project root. GitHub renders fenced Mermaid blocks in Markdown automatically. These are updated conceptual workflow diagrams, not final database schemas or verified implementations.

## Index

- [Overall business workflow](01-overall.md)
- [Inventory and publication](02-inventory.md)
- [Selling price approval](03-price-approval.md)
- [Customer management and engagement](04-customers.md)
- [Appointments and public import requests](05-appointments.md)
- [Quotation lifecycle](06-quotations.md)
- [Reservation lifecycle](07-reservations.md)
- [Vehicle import workflow](08-imports.md)
- [Import holds, cancellation and tracking](09-import-exceptions.md)
- [Sales lifecycle](10-sales.md)
- [Sale cancellations and invoice revisions](11-sale-exceptions.md)
- [Payment recording and verification](12-payments.md)
- [Import payment allocation transfer](13-payment-transfers.md)
- [Refunds and payment corrections](14-refunds-corrections.md)
- [Handover workflow](15-handovers.md)
- [Representative commissions and payouts](16-commissions.md)
- [Shared approval pattern](17-approvals.md)
- [Exclusive vehicle allocation](18-allocation.md)
- [Final customer document catalogue](19-documents.md)
- [Documents through customer journey](20-document-journey.md)
- [Reference generation](21-references.md)
- [Conceptual business relationships](22-relationships.md)
- [Role dashboards and analytics](23-dashboards.md)
- [Notifications and scheduled jobs](24-notifications.md)
- [Account invitation and authentication](25-authentication.md)
- [Application architecture](26-architecture.md)
- [Development and deployment workflow](27-deployment.md)
- [Backup and disaster recovery](28-backup-recovery.md)
- [Testing and production readiness](29-testing.md)
- [Implementation roadmap](30-roadmap.md)

- [Payment arrangements](31-payment-arrangements.md)
- [Finance company settlement](32-finance-company-settlement.md)
- [Payment status and handover eligibility](33-payment-status.md)

## Review notes

- Latest payment policy: separate mandatory customer-import advance, mandatory down payment for all sales (default Rs. 35 million editable; manually lower where necessary), flexible import down payment timing, multiple installments per stage, final settlement by customer or finance company or both. Full verified settlement before handover is mandatory with no exceptions.
- Latest confirmed scope: no vehicle costs, maintenance, discounts, charges, profit or dedicated reports.
- Six transactional PDF document types; payment statements generated manually. No separate correction or invoice adjustment PDF. Legal invoice/receipt requirements remain unverified.
- 11 independent reference counters and two derived references.
- Diagram branches represent conceptual workflows; exact state names, approval invalidation and technical data constraints need implementation review.
- Transaction-specific negotiated prices require CEO approval and do not automatically update the public listing price. See the business requirements and architecture for the status of implementation details.
- No repository changes performed. Mermaid syntax uses standard flowchart, stateDiagram-v2 and erDiagram constructs; rendering has not been tested in GitHub.

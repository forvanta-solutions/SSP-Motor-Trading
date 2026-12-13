# Application architecture

Approved stack and proposed implementation boundaries. [Requirements](REQUIREMENTS.md) govern business behavior; physical schemas and API contracts will be designed during their phases.

## Platform

| Layer | Selection |
|---|---|
| Web application | Nuxt, Vue 3, TypeScript |
| Components and styling | Nuxt UI, Tailwind CSS, Geist |
| Client state | Pinia and composables |
| Server | Nitro REST API, modular monolith |
| Validation | Zod for shared schemas and server-side input validation |
| Persistence | Drizzle ORM, Cloudflare D1 (production database `ssp-db`, intended binding `DB`) |
| Files | Cloudflare R2 |
| Runtime | Cloudflare Workers |
| Email / spam | Brevo / Cloudflare Turnstile |
| Tooling | npm, Git, GitHub, Wrangler; Vitest, Nuxt tests, Playwright |

Pin compatible versions and check runtime compatibility during initialization; no assumption that a Node-only library works in Workers. Free-tier-first; monitor capacity, storage, execution and email quotas and upgrade when needed. No dedicated report engine.

## Proposed organization

Launch with one operating branch. Design the database to support future branches.

```text
app/                 # Nuxt pages, layouts, components, composables, stores
server/api/          # REST handlers
server/services/     # business modules and transaction orchestration
server/repositories/ # Drizzle persistence and guarded writes
server/utils/        # auth, errors, storage, validation, reference allocation
shared/              # types, schemas, currency and time helpers
database/            # schema, migrations and development seeds
tests/               # unit, integration and end-to-end
```

Use Nuxt conventions appropriate to the selected version. Module boundaries: identity/access, inventory/pricing, customers/engagement, reservations/quotations, imports, sales/allocation, payments/refunds, handovers, commissions, documents, CMS, dashboards, notifications and operations. Public and protected layouts use the same server deployment; public endpoints return dedicated sanitized projections. Avoid cross-module writes outside shared service operations.

The home-page CMS stores immutable hero and "Our approach" text revisions with separate publication events for each section. Only the CEO edits or publishes these sections while Manager/Staff CMS delegation remains open. Public endpoints return only each section's currently published title and description; media and other sections follow when their content and assets are approved.

Privacy and website terms use separate immutable text revisions and publication events because legal text exceeds the home-section length limit. Only the CEO may create or publish these revisions. Public endpoints return the latest published version only; pages remain unavailable until approved text is supplied and published. Legal review remains a production release requirement.

Public showroom and test-drive requests use the shared ENQ inbox with a linked appointment record for structured type and preferred time. A request does not allocate a vehicle. Appointment decisions and manually triggered confirmation email are separate operations; submission itself sends no email.
Manual appointment confirmation email claims the latest confirmed decision once before calling Brevo. Store the provider acceptance ID when available. An uncertain provider result or unrecorded receipt blocks automatic retry and requires operator reconciliation; provider acceptance is not proof of inbox delivery.
Public vehicle import requests likewise enter the shared ENQ inbox with structured vehicle requirements and consent time. Submission does not register a customer or create an import order; CEO/Staff conversion requires a separate authorized workflow.
Conversion links a reviewed request to one customer-specific import draft in a guarded D1 batch. The customer must already be linked to the enquiry and active, and the full import price and payment plan is entered using the existing validation. Preserve the original request and immutable conversion link; an ordinary customer-specific import can still be created independently.

## Request and data flow

UI -> validated REST handler -> authenticated actor and permission checks -> domain service -> repository/atomic database operation -> audit/notification/document side effects -> sanitized response. UI never calculates authoritative totals or grants privileges. Proposed error contract: stable code, safe message, field errors and correlation ID; never include secrets or stack traces. Use pagination and bounded filters; index common status, reference and customer/vehicle lookups. Persist UTC instants; display Asia/Colombo; annual reference reset uses local year.

## Integrity and concurrency

Use UUID internal keys, unique immutable human references, atomic sequence allocation and exclusive vehicle allocation. Use integer LKR minor units (proposed) with safe bounds. Derive verified payment balance from immutable ledger events and allocation history, including refunds/reversals only once. Preserve stage, payer and reference during import transfer. No draft sale payment except approved transfer. Database guard must reject concurrent overpayment, duplicate transfer, duplicate active allocation, stale approval and duplicate successful handover. Handover finalization must recheck stage totals and exact zero outstanding, confirmed sale, arrival, checklist and approvals atomically; no role override. Price revisions/refunds/reversals that reopen balance must invalidate financial eligibility without releasing allocation. Select and test D1-supported guarded statements/batches and concurrency guarantees; do not assume interactive transactions are supported. If a design cannot meet invariants, change design before release.

Use idempotency for retryable writes and unique event keys; commit durable business state before external email/PDF side effects, with retry/reconciliation. Preserve versions of issued documents; R2 writes cannot be assumed atomic with D1. Reconcile missing/orphan objects. No automatic payment statement generation/email.

## Security

Nuxt Auth Utils is the preferred authentication solution, subject to Cloudflare Workers compatibility and security verification during the authentication phase.

Username/password invitation flow, single-use hashed tokens, strong password hashing compatible with Workers, mandatory TOTP for Admin/CEO, hashed recovery codes, fixed eight-hour revocable sessions, secure HttpOnly cookies, CSRF protection for state-changing cookie requests, HTTPS, rate limiting and Turnstile on public forms. Enforce server permissions on every route and object; sensitive ID files only CEO/Manager (Staff upload only), no public/private key mixing. Validate file size/type/content, generate storage keys, restrict signed downloads or authenticated streaming; public optimized photos only. Avoid personal identifiers, credentials and payment evidence in logs. Audit approvals, rejected/verified payments, corrections, price revisions, allocations, account actions and document issuance. Separate privileged backups and destructive restore from ordinary application permissions. Secrets stored outside Git.

## UI and performance

Premium light public site, responsive internal layouts, accessible forms, field errors, loading/empty/error states, keyboard navigation, consistent currency/date formatting. Public catalogue 12/page. Operational tables search/filter/sort/paginate, with role-safe dashboard drill-down. Do not load unbounded transaction histories in UI. Test with ten concurrent users, 1,000 vehicles, 2,000 customers and sales, 10,000 payments; 80% business logic coverage target. Unit tests for financial calculations and authorization; D1 integration tests for migrations/concurrency; Playwright critical role flows. Verify deployment build on Workers runtime.

## Environments and delivery

Local, staging and production have distinct D1 databases, R2 buckets, secrets, email configuration and Turnstile keys. Production logical DB `ssp-db`; actual staging/local naming and bindings set during provisioning. Preserve existing branding/repository before fresh initialization. Use short feature branches, Conventional Commits, exact `git add` paths, review diff and run lint/typecheck/tests/build before local merge. CI checks; manual staging migration/deploy, validate, backup before DB-changing production release, apply migrations, manual deploy, smoke test, tag. Worker rollback does not undo DB changes; use compatible migrations and separate authorized DB recovery. No automatic production deployment.

## Scheduled work and recovery

15-minute reservation and ordinary draft expiry/reminder checks; daily token/notification cleanup; notification retention 90 days, polling 60 seconds. Record Brevo delivery status and deduplicate requests; keep retries manual until production, with operator reconciliation for uncertain provider outcomes. Password-reset attempt history links an internal account ID for guarded retries but the Admin technical response excludes that ID and recipient address. An uncertain reset attempt blocks a later send until Admin records Brevo nonacceptance and a one-time authorization; the public reply remains generic. Decide any production automatic retry policy before enabling it. Daily 03:00 Asia/Colombo database export and incremental files, encrypted backup with checksums/manifests, seven daily/twelve weekly/twelve monthly database slots, monthly encrypted offline copy, quarterly isolated restore test. Target RPO 24h for accessible backups and RTO 4h; account-level loss may exceed RPO. Alert operator/Admin on failure. CEO authorizes destructive recovery; restore isolated first, verify DB and object consistency, then authorized production restore and smoke tests. Test actual D1 export/restore and R2 limits before production.

## Open implementation decisions

Exact package versions, authentication implementation, schema, API contracts, supported D1 atomic write strategy, PDF library/font embedding, storage binding names, retry schedule, monitoring thresholds and production legal document requirements. Decide in the relevant phase, update this file and tests; avoid standalone specs until needed.

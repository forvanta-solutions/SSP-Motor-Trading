# SSP Motor Trading

Internal vehicle trading management system and public vehicle catalogue for SSP Motor Trading (Pvt) Ltd, Sri Lanka.

## Scope

Manage inventory, customers, reservations, quotations, imports, sales, verified payments, refunds, vehicle handovers, representative commissions, public enquiries, appointments and website content. Five role-specific dashboards provide operational and financial visibility according to permissions. There is no dedicated reporting module, acquisition-cost accounting or customer loan repayment management.

## Stack

Nuxt / Vue 3 / TypeScript / Nuxt UI / Tailwind CSS / Geist; Pinia and composables; Nitro REST API; Drizzle ORM / Cloudflare D1 (`ssp-db` production logical name); Cloudflare Workers, R2 and Turnstile; Brevo transactional email; npm, Git and Wrangler.

## Documentation

- [Requirements](docs/REQUIREMENTS.md): authoritative approved business rules.
- [Architecture](docs/ARCHITECTURE.md): technical design and development standards.
- [Permissions](docs/PERMISSIONS.md): role and action restrictions.
- [Forms](docs/FORMS.md): implementation-oriented input catalogue.
- [Documents](docs/DOCUMENTS.md): six customer PDF types.
- [Roadmap](docs/ROADMAP.md): implementation sequence.
- [Progress](PROGRESS.md): verified development progress.
- [Workflow diagrams](docs/diagrams/README.md): existing conceptual workflows.

Requirements take precedence over diagrams and proposed implementation details. Resolve discrepancies before implementing; do not silently change approved policies.

## Development setup

The application is planned for fresh initialization after preserving the old repository and branding. The following commands are intended **after** the Nuxt project, lockfile and npm scripts exist; they are not evidence of a currently runnable application.

```sh
npm ci
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
```

Use the Node version pinned during initialization. Configure local environment bindings and secrets using an example configuration without real credentials. Keep local, staging and production databases, buckets, secrets and email settings isolated. Never point development tools at production by default.

Use short feature branches, small Conventional Commits, exact staged paths and local merges after checks. Deploy manually through the documented staging and production process. See Architecture for safeguards.

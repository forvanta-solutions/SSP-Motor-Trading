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

Build the Nuxt application from scratch. The [legacy SSP application](https://github.com/scredy/ssp_v1) is a read-only source for reusable assets and implementation references. Keep its code, business data, and unapproved functionality out of the new application. Local copies of the [legacy branding files](https://github.com/scredy/ssp_v1/tree/b7e0e2aa5154795b42b97a9fe76359ba026a16cf/apps/web/public/branding) are kept in the ignored `docs/reference-assets/` directory. Copy individual assets into the application only when needed and approved for use. Confirm official branding and updated PDF specimens in their relevant phases. Those materials are not prerequisites for Phase 1.

The following commands apply after the Nuxt project, lockfile, and corresponding npm scripts exist.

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

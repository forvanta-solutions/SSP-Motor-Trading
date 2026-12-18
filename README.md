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

### Phase 21 CI verification

The checks-only workflow in `.github/workflows/ci.yml` uses Node `24.18.0` from `.node-version`. It runs on pushes, pull requests and manual dispatch. It installs from `package-lock.json`, then runs lint, typecheck, tests, the Nuxt Cloudflare build and a Worker output check. It has no deployment step or Cloudflare credentials.

From the repository root in PowerShell, stop any running development server before a clean install, then run:

```powershell
node --version
npm.cmd ci
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
Test-Path -LiteralPath '.output/server/index.mjs'
Test-Path -LiteralPath '.output/server/wrangler.json'
npm.cmd exec -- wrangler deploy --dry-run --config .output/server/wrangler.json
git diff --check
```

Confirm the Node version is `v24.18.0`, both Worker output checks return `True`, and Wrangler's dry run succeeds. The dry run compiles the generated Worker bundle without uploading it. Once you authorize a push, inspect the GitHub Actions **CI** run for this branch and confirm every step passes. A local run does not verify GitHub's runner; do not mark CI verified until that run succeeds. This workflow never deploys the application.

### Phase 21 deployment readiness

`wrangler.local.jsonc` is for local emulation only. `wrangler.jsonc` does not yet define staging or production resources. Do not run a remote migration or deploy with either file until separate environment configurations have been reviewed and provisioned. The authentication endpoints now have an opt-in remote gate, but remote bindings and security acceptance are pending. CI also needs a successful GitHub Actions run after an authorized push.

The authentication gates have an opt-in remote configuration: `ENABLE_AUTH_SESSIONS=true` and `AUTH_APP_ORIGIN` set to the exact HTTPS origin with no trailing slash or path. Invitation and password-reset email origins must match it. Remote activation and TOTP enrollment require the same `Origin` header; password reset already requires it. Provision the existing D1, rate-limit, TOTP key and email bindings separately for each environment. This code alone is not a staging or production configuration or a completed security acceptance test.

For each remote environment, record and verify its Worker name, D1 database ID and `DB` binding, separate `PUBLIC_FILES` and `PRIVATE_FILES` R2 buckets, rate-limit bindings, Turnstile hostname/keys, Brevo settings, origin and session settings, and scheduled triggers. Keep secrets out of Git. Confirm staging is protected with Cloudflare Access where required. Keep staging and production resource IDs distinct; neither may reference the local D1 ID.

`wrangler.remote.example.jsonc` is a non-runnable binding checklist with deliberate placeholders. Create distinct staging and production configurations only after provisioning; use production logical D1 name `ssp-db` and a separate staging database. Give each rate-limit binding a unique positive numeric namespace ID across the Cloudflare account so staging and production do not share counters. Keep `ENABLE_AUTH_SESSIONS` false until remote authentication and environment checks pass. Set `BREVO_API_KEY`, `TURNSTILE_SECRET` and `TOTP_ENCRYPTION_KEY` as environment-specific secrets outside Git. After completing a configuration, build and inspect Nuxt's generated `.output/server/wrangler.json` to confirm every required binding survived generation before any manual remote action.

The reviewed `wrangler.staging.jsonc` now names the isolated staging resources and public Turnstile site key. Use `$env:SSP_BUILD_TARGET = 'staging'` before `npm.cmd run build` so Nitro generates a Worker config with those bindings; clear the variable afterward. The staging Admin bootstrap script accepts only a synthetic `@example.test` account, checks the staging Worker name and D1 UUID, and saves its one-time activation token under ignored `.wrangler/`. Run it only after remote staging migrations, with `npm.cmd exec -- tsx scripts/bootstrap-admin-staging.ts .wrangler/first-admin-staging.json`. Do not put the token, Turnstile secret or TOTP encryption key in Git or command output. No Brevo sender is configured for the initial staging walkthrough.

After a real staging configuration exists, run `npm.cmd exec -- tsx scripts/validate-remote-config.ts <staging-config.jsonc>` from the repository root. Add `<production-config.jsonc>` once production is configured to check cross-environment separation. The preflight rejects placeholders, local D1 IDs/settings, missing bindings, shared D1/R2 resources or rate-limit namespaces, and mismatched account email/Turnstile origins. It reads configuration files only; it does not contact Cloudflare or prove that the resources exist. The example template intentionally fails this check.

#### Manual staging setup, when resource creation is authorized

1. Review the intended Cloudflare account, service limits and any charges. Use only synthetic staging data. Sign in with Wrangler from PowerShell at the repository root and confirm the account with `npm.cmd exec -- wrangler whoami`. Keep the account choice and resulting IDs in the release notes; do not paste credentials into Git.
2. Create one staging D1 database and two distinct R2 buckets. Suggested names are `ssp-db-staging`, `ssp-public-files-staging` and `ssp-private-files-staging`; confirm availability before creation. After approval, the manual commands are `npm.cmd exec -- wrangler d1 create ssp-db-staging`, `npm.cmd exec -- wrangler r2 bucket create ssp-public-files-staging`, and `npm.cmd exec -- wrangler r2 bucket create ssp-private-files-staging`. Decline any prompt to change the root Wrangler config automatically. Record the returned D1 UUID. Do not make the private bucket publicly accessible.
3. Arrange a staging hostname protected by Cloudflare Access and separate staging Turnstile keys. Prepare a staging Brevo sender/configuration and environment-specific secrets without committing their values. `wrangler secret put` can deploy a Worker immediately, so defer that command to the authorized staging release procedure.
4. Create and review a staging config from `wrangler.remote.example.jsonc`, replacing every placeholder with the actual staging values. Keep `ENABLE_AUTH_SESSIONS=false` until staging authentication acceptance. Assign rate-limit namespace IDs that are not used by another Worker in the account. Run the staging-only preflight above and build. Then run `npm.cmd exec -- tsx scripts/validate-worker-output.ts <staging-config.jsonc> .output/server/wrangler.json` and Wrangler's dry run. The output check compares the generated name, entry point, DB/R2/rate-limit bindings, variables and triggers with the reviewed config; it reads local files only. Resolve any generated-config mismatch before a remote migration or deploy. The current binding-free build output is expected to fail this check.
5. Provision production resources separately only after staging acceptance and a reviewed production plan. Use production logical D1 name `ssp-db`. Run the two-config preflight before production migration or deployment. No resource creation, migration, secret upload or deployment is automated by this repository.

The manual release order is: verify CI and the intended environment; review pending migrations; validate them against staging; manually deploy and smoke-test staging; take a verified production backup before database changes; apply reviewed production migrations; manually deploy the compatible Worker; smoke-test; then record the release. If a Worker rollback is needed, check schema compatibility first. A Worker rollback does not reverse D1 migrations. Follow the authorized database recovery procedure for data restoration. These steps are a release checklist, not evidence that remote infrastructure exists or has been tested.

Use short feature branches, small Conventional Commits, exact staged paths and local merges after checks. Deploy manually through the documented staging and production process. See Architecture for safeguards.

### Launch hardening notes

- **Workers plan.** By owner decision the site runs on the Workers Free plan (about 10 ms of CPU per request). New passwords use `pbkdf2-sha256-v3`: one PBKDF2-SHA256 call whose iteration count (`passwordHashIterations`, currently 20,000) is stored in the hash. This fits the Free plan but is well below OWASP's 600,000 recommendation. To restore full strength after moving to Workers Paid, raise `passwordHashIterations` in `server/services/auth/password.ts` (up to 100,000 per call); existing hashes keep verifying at their stored count, and users get the new strength the next time they set a password. Older `pbkdf2-sha256-v2` hashes (6 × 100,000 rounds) still verify, but only within Workers Paid CPU limits, so on the Free plan reset those accounts' passwords. Hashes in the single-call `pbkdf2-sha256-v1` format cannot be verified on Workers; reset those accounts' passwords instead.
- **Invitations.** `SYNTHETIC_ACCOUNTS_ONLY=true` (set in the local and staging configs) restricts invitations to `@example.test` accounts. Leave it unset in production so real staff can be invited.
- **Rate limits.** Sign-in is limited per client IP (`LOGIN_IP_LIMIT`, 30/min) and per username (`LOCAL_LOGIN_LIMIT`, 5/min). Activation, password reset, reset requests and TOTP enrollment are limited per client IP. No limiter uses a single shared key, so one caller cannot lock out everyone.
- **Security headers.** `nuxt.config.ts` sets CSP, HSTS, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` and `nosniff` on every response. Check the browser console on staging after changing third-party scripts.
- **Fonts.** Geist is bundled from `@fontsource/geist`, so builds need no font CDN.

### Local authentication verification

From the repository root in PowerShell, apply local migrations, build the Worker, and start it over HTTPS:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run build
npm.cmd exec -- wrangler dev --config wrangler.local.jsonc --local --local-protocol https --ip 127.0.0.1 --port 8787
```

Use synthetic accounts. The local Worker needs a development-only `TOTP_ENCRYPTION_KEY` in the ignored `.dev.vars` file. Keep the same key while reusing a local database with enrolled accounts.

To try the internal system quickly, after the migrations run `npm.cmd run auth:seed-local-demo -- "<local password, 15+ characters>"`. It creates activated `demo.manager`, `demo.staff` and `demo.rep` accounts in local D1 only (synthetic `@example.test` addresses). `TOTP_ENCRYPTION_KEY` must be 64 hexadecimal characters.

- Open `/account/accounts` as an enrolled Admin. Invite a synthetic Staff account, replace the link, and confirm the original link fails. Revoke the replacement and confirm it fails too. Issue another link and activate the same account.
- Sign in as Staff in a separate browser session. Check My profile, save a synthetic phone number, and reload to confirm it persisted. Change the password and verify that other sessions end. Sign in with the new password, then deactivate the Staff account from the Admin session and confirm Staff access ends.
- With an eligible synthetic Admin or CEO, confirm authenticator setup and sign in with the next code. Generate recovery codes, verify they are shown once, and test one successful recovery-code sign-in followed by rejection on reuse. Keep setup keys and recovery codes private.
- Record lint, type check, test, build, and browser results with the tested commit before closing Phase 4. Verify Brevo invitation and password-reset delivery separately with an authorized test mailbox. Local activation links and automated email-provider tests do not establish mailbox delivery.

### Phase 5 foundation verification

From the repository root in PowerShell, check the combined Phase 5 changes:

```powershell
git rev-parse --short HEAD
git status --short
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd exec -- wrangler d1 migrations list DB --config wrangler.local.jsonc --local
```

- Check that migrations `0015_business_reference_counters.sql` and `0016_business_audit_events.sql` are applied locally. The D1 suites cover ten concurrent reference allocations, the Colombo year boundary, counter exhaustion, and rollback when an audit insert fails.
- Check the unit results for exact LKR conversion, Colombo dates, derived references, role restrictions, account-list response fields, and validation response and log correlation.
- With the rebuilt local HTTPS Worker, confirm Manage accounts opens for a synthetic Admin and rejects a signed-in Staff account. Sign in as Staff and confirm My profile still loads.
- Record the tested commit, check results, and any outstanding failures in [PROGRESS.md](PROGRESS.md). Apply business-specific permissions, audit writes, and reference allocation to each workflow as it is implemented.

### Phase 6 inventory verification

From the repository root in PowerShell, verify the full migration chain against local D1 and rebuild the local Worker:

```powershell
git rev-parse --short HEAD
git status --short
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd exec -- wrangler d1 migrations list DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd exec -- wrangler dev --config wrangler.local.jsonc --local --local-protocol https --ip 127.0.0.1 --port 8787
```

Use a synthetic branch, vehicle, and accounts:

- As Staff, register a vehicle, find it by reference, and update its specs and listing content. Check that a duplicate chassis is rejected and that saving an edit from an older tab prompts a reload. Record the branch arrival date and check the Colombo date after reloading.
- Upload an image and an auction-sheet PDF. Confirm the thumbnail, full image, and downloaded PDF still work after a reload. As Manager, verify the files open and upload controls are hidden. As Admin, verify the internal file URLs are denied.
- As Manager, submit a price proposal. As CEO, approve it, check price history, and reject a second proposal. Confirm the rejection preserves the approved price. Use a separate vehicle to check that marking for publication requires an approved price, then confirm marking and unmarking persist.
- Record the tested commit and actual results in [PROGRESS.md](PROGRESS.md).

### Phase 7 customer and enquiry verification

From the repository root in PowerShell, verify the local D1 migrations and build:

```powershell
git rev-parse --short HEAD
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd exec -- wrangler dev --config wrangler.local.jsonc --local --local-protocol https --ip 127.0.0.1 --port 8787
```

Use synthetic accounts, records, and PDFs:

- As Staff, register a customer, search for it using two formats of the same phone number, and check that duplicate registration is rejected. Edit the contact details in one tab and verify that a stale edit in another tab is rejected.
- Submit two ID PDFs as Staff. Verify Staff cannot download the latest PDF, then sign in as Manager and confirm the second PDF downloads. Confirm that Staff cannot see NIC or passport details in the customer details response.
- As Manager, replace a synthetic identity number and verify a duplicate number is rejected. Verify Staff cannot open the replacement form or submit to its endpoint.
- With a disposable synthetic customer marked archived in local D1, check that lookup labels it Archived and the enquiry picker omits it. As CEO, restore it with a reason. Confirm it becomes Active, can be selected again, and has one restore audit entry. Check that Manager cannot restore an archived record.
- Record a walk-in enquiry and add a follow-up note before linking an existing customer. Close and reopen the enquiry and confirm the author and time appear in status history. Check that the inbox filters use the latest status and that the customer link and notes persist after reload.
- As Admin, verify direct access to customer and enquiry details is denied. Record the tested commit and results in [PROGRESS.md](PROGRESS.md).

### Phase 8 reservation verification

From the repository root in PowerShell, apply the local migrations and verify the build:

```powershell
git rev-parse --short HEAD
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd exec -- wrangler dev --config wrangler.local.jsonc --local --local-protocol https --ip 127.0.0.1 --port 8787
```

Use synthetic customers, vehicles, and employee accounts.

- As Staff, reserve an eligible vehicle with an approved price. Confirm the reference and Sri Lanka expiry on the details page. Try reserving the same vehicle again and confirm the allocation blocks it. Check that searching by customer or vehicle reference and filtering by status work together.
- As Manager, open the extension form in two tabs. Save a later expiry with a reason in one tab, then confirm the other tab's submission is rejected. Cancel the reservation with a reason, confirm the record remains in history, and reserve the same vehicle again. Verify Staff cannot extend or cancel.
- Create an active reservation due within 24 hours. Trigger the local job twice and check that the reminder badge appears and the second run queues no additional reminder for that expiry. Extend beyond the reminder window and confirm the old badge disappears.
- Trigger the job after a synthetic reservation expires. Confirm its status changes to Expired and its vehicle can be reserved again. As Admin, confirm the reservation list and details APIs return `403`.

Run the scheduled event from a second PowerShell terminal while the local HTTPS Worker is running:

```powershell
Invoke-RestMethod -SkipCertificateCheck 'https://127.0.0.1:8787/cdn-cgi/local/scheduled?cron=%2A%2F15%20%2A%20%2A%20%2A%20%2A&format=json'
```

Record the tested commit, automated results, and browser results in [PROGRESS.md](PROGRESS.md).

### Phase 9 import verification

Run these commands from the repository root in PowerShell. Start the local Worker after the build passes.

```powershell
git rev-parse --short HEAD
git status --short
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd exec -- wrangler d1 migrations list DB --config wrangler.local.jsonc --local
npm.cmd exec -- wrangler d1 execute DB --config wrangler.local.jsonc --local --command 'PRAGMA foreign_key_check;'
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd exec -- wrangler dev --config wrangler.local.jsonc --local --local-protocol https --ip 127.0.0.1 --port 8787
```

Open `https://127.0.0.1:8787` and use synthetic CEO, Manager, Staff, and Admin accounts, customer records, vehicles, and PDFs.

- **Company stock.** As Staff, create a company-stock draft. As CEO, reject it once with a reason, then approve its current version. Record purchase, Bill of Lading approval, shipment, Sri Lanka arrival, customs clearance, and branch arrival in order. Check that arrival and clearance reject earlier dates. Release the vehicle as CEO and confirm the import appears under Completed. Check that listing and reservation still require an approved selling price.
- **Customer order and agreement.** Create a customer-specific draft and confirm a valid plan shows separate advance and down payment targets. Try an amount where the default LKR 35 million down payment plus the advance exceeds the price, then enter a lower down payment. Try approving with a missing address, customer ID document, or signed agreement. Complete the prerequisites and approve. Upload two synthetic agreement versions before approval and check that the CEO downloads the latest version from the draft. Confirm the download route denies Staff.
- **Customer advance and purchase.** Open Import advances as Manager and record part of the advance. Confirm the Manager cannot verify their own record and that pending or rejected payments do not unlock purchase. As CEO, verify installments to the exact target. Check that each verified `PAY` reference has the matching `REC` reference and that the remaining advance reaches zero. Record purchase and check that the vehicle remains unpublished, unavailable for reservation, and allocated to the import.
- **Customer milestones and price.** Take the customer import through shipment, clearance, and branch arrival. As CEO, reject a final-price amount below the agreed advance plus down payment, then approve a valid amount. Check that the final amount appears in the import row and leaves the inventory listing price unchanged. Check that company-stock release is unavailable for this import.
- **Hold, tracking, and cancellation.** Hold a synthetic active import and check that its next milestone is unavailable. Resume and confirm it continues from the same milestone. Revoke tracking on a separate active customer import and confirm its internal milestones remain available. Cancel a purchased customer import and confirm the Cancelled filter retains the record and the linked vehicle remains unavailable and allocated.
- **Roles and stale updates.** Use two tabs to submit a stale order approval or milestone. Check that it requires a reload. Signed agreement and CEO decision routes must deny Staff directly. The import advances API must deny Staff, and the internal import list and payments must deny Admin.
- **Populated migration upgrade.** On an isolated local database at migration `0047` with a synthetic shipment and Bill of Lading decision, apply the remaining migrations. Verify both records still appear on their import after `0048`, and confirm `PRAGMA foreign_key_check;` returns no violations. A database that already recorded `0048` will skip it.

Record the tested commit, automated test count, populated migration result, and browser checklist outcomes in [PROGRESS.md](PROGRESS.md).

### Phase 10 quotation verification

From the repository root in PowerShell, install the locked dependencies and verify the local database and Workers build.

```powershell
git rev-parse --short HEAD
git status --short
npm.cmd ci
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd exec -- wrangler d1 migrations list DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

After the build passes, start the local Worker and open `https://127.0.0.1:8787`.

```powershell
npm.cmd exec -- wrangler dev --config wrangler.local.jsonc --local --local-protocol https --ip 127.0.0.1 --port 8787
```

Use synthetic employee accounts, customers and vehicles.

- **Drafts and search.** As Staff, create a local draft and an import draft. Check that each gets a different `QUO` reference. For the import, confirm the separate advance and down payment, and check that the form rejects a plan above the quoted price. Search by `QUO` and `CUS` references and combine search with type and status filters. Confirm the local quotation leaves its vehicle unreserved.
- **Review and revision history.** As Manager, approve a local offer at the current approved vehicle price. Check that a local offer at a different price requires CEO approval and that CEO approval leaves the inventory price unchanged. Revise an approved offer, confirm the new revision starts as Draft, and check that the original decision remains visible. Open the same revision in two tabs and confirm a stale save or decision prompts a reload.
- **PDF preview.** As CEO or Manager, prepare and download an approved local and import quotation. Check the reference, Sri Lanka validity date, payment plan, page breaks, and internal-preview label. Create a new revision and confirm the earlier preview still shows the saved terms. As Staff, confirm the preview link is hidden and the direct URL returns `403`.
- **Cancellation and expiry.** Cancel a current offer as CEO or Manager and check the reason and original decision in history. Renew it under the same reference and confirm it needs fresh approval. On an expired fixture, check the Expired filter and confirm review and document preparation are unavailable. The automated suite checks the exact Sri Lanka expiry boundary.
- **Role boundaries.** As Staff, check that quotation preparation is available and approval, cancellation, and document snapshot actions are unavailable. As Admin, check that both list and detail APIs return `403`.

Record the tested commit, automated results, and browser results in [PROGRESS.md](PROGRESS.md).

### Phase 11 sales and invoice verification

Use a local Worker and synthetic sales, customers, payments, and PDF files. From the repository root in PowerShell, stop any running local Worker before the clean install.

```powershell
git rev-parse --short HEAD
git status --short
npm.cmd ci
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd exec -- wrangler d1 migrations list DB --config wrangler.local.jsonc --local
npm.cmd exec -- wrangler d1 execute DB --config wrangler.local.jsonc --local --command 'PRAGMA foreign_key_check;'
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Check that there are no outstanding local migrations or foreign key violations. After the build passes, start the local Worker and open `https://127.0.0.1:8787/sales`.

```powershell
npm.cmd exec -- wrangler dev --config wrangler.local.jsonc --local --local-protocol https --ip 127.0.0.1 --port 8787
```

- **Drafts and allocation.** Create a direct sale and convert an active reservation on another vehicle. Check that each draft owns its vehicle allocation and that conversion uses the latest approved price. Try drafting the same vehicle twice and confirm that only one draft succeeds. Cancel an ordinary draft and verify that its vehicle becomes eligible again. The automated suite covers the 24-hour expiry boundary and allocation release.
- **Approval and confirmation.** As Manager, create a draft with a negotiated price and leave Representative blank. Use an arrived vehicle with a chassis number and a customer with an address and ID. Upload a synthetic signed agreement. Check that **Confirm sale** stays disabled until the CEO approves both the Manager draft and negotiated price. Confirm the eligible draft, then refresh and verify the Confirmed status, invoice reference, version 1, issue date, and total. Check that the approved vehicle listing price stayed the same.
- **Linked import advances.** Create a sale draft from a purchased customer import at branch arrival with a CEO-approved final price and at least two verified synthetic cash advance installments. Transfer them as CEO. Check that the original `PAY` and `REC` references are visible in the picker, each successful transfer increases the amount once, and confirmation remains blocked while any required advance is missing. As Manager, verify that the transfer totals are visible while the picker and direct transfer API are restricted.
- **Invoice previews and revision requests.** Download the version 1 PDF as CEO or Manager and review its layout, references, Sri Lanka date, and LKR total. As CEO, request a different price, attach a synthetic customer agreement PDF, and download it again. Reject the request and verify the reason, the unchanged invoice total, and the closed upload control. The automated suite checks historical invoice versions using synthetic revision records.
- **Confirmed cancellation and access.** Authorize cancellation as CEO on a separate confirmed sale. Verify that the sale appears under **Cancellation pending**, its reason and invoice remain visible, and the vehicle still cannot be allocated to another sale. As Manager, confirm that authorization and price revision controls are unavailable. As Staff or Admin, verify that the protected sales and invoice URLs return `403`.

Record the tested commit, migration and foreign key results, automated test count, build result, and browser outcomes in [PROGRESS.md](PROGRESS.md).

### Phase 12 payments and refunds verification

Use synthetic records. Stop the local Worker before installing dependencies, then run these commands in PowerShell from the repository root.

```powershell
git rev-parse --short HEAD
npm.cmd ci
npm.cmd test -- tests/integration/import-down-payment-migration.spec.ts
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd exec -- wrangler d1 execute DB --config wrangler.local.jsonc --local --command 'PRAGMA foreign_key_check;'
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Expect no foreign key violations. After the build, start the local Worker.

```powershell
npm.cmd exec -- wrangler dev --config wrangler.local.jsonc --local --local-protocol https --ip 127.0.0.1 --port 8787
```

- **Import installments and transfers.** Record separate advance and down payment installments and verify that only the advance unlocks purchase. Test a bank transfer with private PDF evidence and a cheque with a valid clearance date. Transfer both stages as CEO and check that the linked sale shows each original `PAY` and `REC` once. Verify that a refunded advance can be restored through a verified replacement and a CEO transfer.
- **Sale installments and settlement.** On a confirmed sale with a mixed final settlement plan, record customer and finance company payments. Check that pending funds do not change verified balances, an ineligible payer is rejected, and a Manager cannot verify their own payment. Verify all required stages and check that inventory shows **Sold**. Verify a partial refund and check that the vehicle returns to **Sale in progress** with its allocation retained.
- **Refunds and corrections.** Authorize a partial refund, record execution with evidence, and verify it. Check that only verification changes the balance and makes a voucher preview available. Cancel a separate refund before execution and check that its amount is available again. Record a description correction, reduction, and eligible reversal on synthetic payments. Check the original references and the resulting net amounts.
- **Statements and invoice revisions.** Compare the manually downloaded sale and standalone import statement previews with their payment screens. A confirmed linked import should use the consolidated sale statement. Check that Manager can download a verified voucher while Staff receives `403` on protected downloads. Approve a price revision with agreement evidence and compare both invoice versions and their common `INV` reference. Verify the public listing price stays unchanged.
- **Cancellation settlement.** On separate ordinary sales, linked sales, and customer imports, check that pending funds and unresolved refunds block release. Resolve pending entries, refund verified funds, and finalize as CEO. Check that ordinary sale allocations are released, linked sale allocations return to the import, and a cancelled customer import retains its allocation until its separate CEO release.

Record the tested commit, populated migration result, foreign key check, automated test count, build, and browser outcomes in [PROGRESS.md](PROGRESS.md).

### Phase 13 handover verification

Use synthetic sales and customers. From the repository root in PowerShell, stop any local Worker before the clean install.

```powershell
git rev-parse --short HEAD
git status --short
npm.cmd ci
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd exec -- wrangler d1 migrations list DB --config wrangler.local.jsonc --local
npm.cmd exec -- wrangler d1 execute DB --config wrangler.local.jsonc --local --command 'PRAGMA foreign_key_check;'
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Expect no outstanding migrations or foreign key violations. Then start the local Worker and open `https://127.0.0.1:8787/handovers`.

```powershell
npm.cmd exec -- wrangler dev --config wrangler.local.jsonc --local --local-protocol https --ip 127.0.0.1 --port 8787
```

- **Preparation and roles.** As Staff, find a confirmed synthetic sale, save the collector details and checklist, reload, and confirm they persist. Check that Staff can submit but cannot review, authorize Manager finalization, view financial readiness, or open the financial sale page. Check that Admin and Representative receive `403` from protected handover endpoints.
- **Review and versioning.** Submit a complete checklist after branch arrival and applicable customs clearance. Reject it as Manager with a reason. Edit and resubmit, then approve as CEO or Manager. Check that a stale draft version and a repeated review cannot succeed.
- **Financial guard.** On a separate sale, leave a required down payment or final balance pending and confirm finalization is blocked. Verify the exact stage amounts and check that readiness becomes eligible. A CEO may finalize an eligible handover directly. A Manager must have CEO approval for the same Manager and current handover version. Check that a second finalization is blocked.
- **Completed state.** Confirm the sale shows Completed, the vehicle shows Handed over, and the derived `HND` reference is recorded. For a linked customer import, confirm completion and disabled tracking. Check that payment, refund, correction, price, sale status and allocation changes are blocked after completion. The automated D1 scenario checks incomplete settlement, one successful completion, a repeated attempt and a blocked payment update.

Record the tested commit, migration and foreign key results, automated test count, build result and browser outcomes in [PROGRESS.md](PROGRESS.md). Customer-ready handover acknowledgement PDF work is scheduled with Phase 14 documents.

### Phase 14 commission and internal document verification

Use synthetic accounts, completed sales, Representative assignments, payouts, recoveries, and signed PDFs. From the repository root in PowerShell, stop the local Worker before the clean install.

```powershell
git rev-parse --short HEAD
git status --short
npm.cmd ci
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd exec -- wrangler d1 migrations list DB --config wrangler.local.jsonc --local
npm.cmd exec -- wrangler d1 execute DB --config wrangler.local.jsonc --local --command 'PRAGMA foreign_key_check;'
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Expect no pending migrations or foreign key violations. Start the local Worker with the Phase 13 command above, then check:

- **Policy and earning.** Create a CEO policy version; confirm a sale keeps the policy effective at its original confirmation date after reassignment or a later policy. Check commission remains estimated until full verified settlement and handover, and that an inactive Representative needs the CEO entitlement decision.
- **Payout and recovery.** Approve the full earned amount as CEO. Record a payout with private PDF evidence. Confirm a Manager cannot verify their own payout, rejected payouts remain in history, and an eligible replacement uses a new COM reference. Authorize a recovery correction with reason and evidence, then record and verify a separate Representative repayment as CEO. Confirm rejected repayments do not count, a pending or verified amount cannot exceed the authorized recovery, and an uncleared cheque cannot be verified. Check Manager cannot record or verify the repayment.
- **Representative visibility.** Sign in as a Representative and check only currently assigned commissions appear. Verify that payout status, authorized recovery, verified repayments, and remaining recovery are correct and no customer details are shown. Check unauthorized commission and evidence URLs return a denial.
- **Leaderboard.** As CEO, Manager, and Representative, check the shared ranking uses earned commission after authorized recovery corrections. Before handover, an estimated commission must not count. Check Staff and Admin are denied and no customer or individual sale details appear.
- **Internal documents.** Confirm original and revised invoice previews preserve their versions. Download an earlier signed sale and customer-import agreement and confirm it differs from the latest upload. Download a long manual payment statement and check its activity table spans A4 pages with repeated headings. Check the refund voucher appears only after verification and the handover acknowledgement preview only after finalization. These PDFs remain internal previews until official branding, specimens, and legal verification are complete.

Record the exact command results and browser observations in [PROGRESS.md](PROGRESS.md). Do not mark Phase 14 complete while customer-ready PDFs or other acceptance criteria remain open.

### Phase 17 public enquiry verification

The public enquiry endpoint requires `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET`, and `TURNSTILE_EXPECTED_HOSTNAME` in the ignored local `.dev.vars` file, plus the `PUBLIC_ENQUIRY_LIMIT` binding in `wrangler.local.jsonc`. For local tests, use Cloudflare's documented dummy sitekey and matching secret; set the expected hostname to `example.com`, which Cloudflare returns for test keys. Never commit real keys. Production requires its own hostname and keys.

From the repository root in PowerShell, apply the consent migration and run the checks:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/public-enquiry.spec.ts tests/unit/verify-turnstile.spec.ts
npm.cmd run build
```

Start the local Worker with the Phase 13 command above. Submit a synthetic enquiry at `/enquire`; confirm the ENQ reference appears in the internal shared inbox and that the consent timestamp is stored. From a public vehicle detail page, submit an enquiry and check the vehicle link. Try missing consent, an expired or missing Turnstile token, a private vehicle reference, and repeated requests past the rate limit. The form must remain unavailable if the Turnstile configuration is missing. Privacy policy publication and its versioned acknowledgement remain in the later content phase.

### Phase 17 visit request verification

Keep the same ignored local Turnstile test configuration. Apply migration 0093, then verify:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/public-appointment.spec.ts tests/integration/public-enquiry.spec.ts
npm.cmd run build
```

At `/appointments/request`, submit a synthetic showroom request with a future Sri Lanka time. From a published vehicle detail page, submit a test-drive request. Confirm both appear in the internal enquiry inbox with their preferred time, ENQ reference and correct vehicle link. Try a past time, missing consent, a private vehicle reference, and requests beyond the local rate limit. Neither submission should allocate a vehicle or send an email; decisions and manual email are subsequent workflow steps.

### Phase 17 appointment decision verification

From the repository root in PowerShell, apply migration 0094 and run the focused checks:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/appointment-decision.spec.ts
npm.cmd run build
```

As CEO, Manager, and Staff, open a synthetic visit request in the enquiry inbox and record a confirmation, rejection, or reschedule with the applicable time and reason. Check that the versioned history remains visible after reload. Confirm that Admin and Representative cannot decide, and that submitting an older version is rejected. A decision must not send an email; manual confirmation delivery is a separate step.

### Phase 17 manual confirmation email verification

Apply migration 0095 and run the checks from the repository root in PowerShell:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/appointment-email.spec.ts tests/integration/appointment-decision.spec.ts
npm.cmd run build
```

The integration test mocks Brevo and sends no real email. For browser review, confirm the send button appears only on the latest confirmed appointment with an email address. Inspect the recipient before clicking. A local Worker requires `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` in ignored `.dev.vars` for a real send; use only an authorized synthetic recipient. Verify a second send is blocked, and that an uncertain result prompts reconciliation instead of automatic retry. Provider acceptance does not prove inbox delivery.

### Phase 17 public import request verification

Keep the local Turnstile test configuration in ignored `.dev.vars`. From the repository root in PowerShell, apply migration 0096 and run:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/public-import-request.spec.ts
npm.cmd run build
```

Submit a synthetic request at `/import-request`; confirm the ENQ reference, contact, message, consent timestamp and requested vehicle requirements in the internal enquiry inbox. Try missing contact, requirements, consent, Turnstile verification, and requests beyond the rate limit. Confirm no customer-specific import order or vehicle allocation was created automatically. Conversion is a later authorized step.

### Phase 17 import request conversion verification

From the repository root in PowerShell, apply migration 0097 and run the checks:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/public-import-conversion.spec.ts tests/integration/public-import-request.spec.ts
npm.cmd run build
```

As CEO or Staff, open a synthetic public import request in the enquiry inbox, link or register the customer, and choose **Prepare import draft from request**. Confirm the requirements are prefilled, enter the approved price/payment plan, and create one draft. Reload the enquiry to see its IMP reference. A second conversion must be blocked. Confirm a Manager cannot convert, an archived customer cannot be used, and ordinary customer-specific draft creation still works. No purchase or allocation occurs at conversion.

### Phase 18 public import tracking verification

From the repository root in PowerShell, run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/public-import-tracking.spec.ts
npm.cmd run build
git diff --check
```

With local Turnstile configured, open `/track-import` and use a synthetic confirmed customer-specific IMP reference and the linked customer's phone. Confirm only reached milestones and basic vehicle make/model/year appear. A wrong phone or reference, a draft, a cancelled or CEO-revoked import, and a completed handover must show the same unavailable message. Confirm repeated lookups reach the rate limit. Do not use real customer details.

### Phase 19 Admin technical dashboard verification

From the repository root in PowerShell, run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/admin-technical-dashboard.spec.ts
npm.cmd run build
git diff --check
```

As Admin, open `/dashboard/admin` and check the account and session counts, comparison, and **Manage accounts** link. Confirm CEO, Manager, Staff and Representative sessions cannot access the API or page data. No customer, vehicle, payment or commission information should appear.

### Phase 19 CEO business dashboard verification

From the repository root in PowerShell, run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/ceo-business-dashboard.spec.ts
npm.cmd run build
git diff --check
```

As CEO, open `/dashboard/ceo` and check the workflow counts, sale confirmation comparison and operational links. Confirm Admin, Manager, Staff and Representative sessions cannot access `/api/dashboard/ceo`. The pending payment count includes both sale and import payment records awaiting verification; it does not claim that funds were received. The shared financial section provides verified monetary totals.

### Phase 19 Manager dashboard verification

From the repository root in PowerShell, run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/manager-operations-dashboard.spec.ts
npm.cmd run build
git diff --check
```

As Manager, open `/dashboard/manager` and check the counts, enquiry comparison and links to authorized tables. Confirm Admin, CEO, Staff and Representative sessions cannot access `/api/dashboard/manager`. The pending payment count is a count of sale payment records, not a verified-money total. A reviewed handover should leave the awaiting-review count; an expired reservation or closed enquiry should not remain active.

### Phase 19 Staff dashboard verification

From the repository root in PowerShell, run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/staff-operations-dashboard.spec.ts
npm.cmd run build
git diff --check
```

As Staff, open `/dashboard/staff` and check the operational counts, enquiry comparison and links. Confirm Admin, CEO, Manager and Representative sessions cannot access `/api/dashboard/staff`. The response must not include prices, payment records, identity document data or commission information. Closed enquiries, decided appointments and cancelled imports should leave the respective open-work counts.

### Phase 19 Representative dashboard verification

From the repository root in PowerShell, run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/sale-commission-policy-snapshot.spec.ts
npm.cmd run build
git diff --check
```

As a synthetic Representative, open `/dashboard/representative` and compare the corrected earned total and rank with `/commissions/mine` and `/commissions/leaderboard`. Confirm only current assignments contribute, commission remains unearned before completed handover, and a CEO-authorized recovery reduces the corrected total. Another Representative's sales must not appear. Confirm Admin, CEO, Manager and Staff cannot access `/api/dashboard/representative`.

### Phase 19 CEO and Manager financial totals verification

From the repository root in PowerShell, run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/public-catalogue.spec.ts
npm.cmd run build
git diff --check
```

As CEO and Manager, compare the financial section of each dashboard with a synthetic confirmed sale's payment statement. Only verified payments, after executed verified refunds and monetary corrections, should contribute. A reversal should reopen outstanding balance. Confirm Admin, Staff and Representative sessions cannot access `/api/dashboard/financial`. Completed handovers and finalized cancellations are outside this before-handover summary; cancellation-pending obligations remain included. Overdue begins the day after the final-balance due date recorded from the signed sale agreement. Older agreements without a recorded date remain outstanding but are not classified as overdue.

### Phase 19 sale agreement due-date verification

From the repository root in PowerShell, apply migration `0099` to the local database and run:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/public-catalogue.spec.ts tests/integration/redeem-invitation.spec.ts
npm.cmd run build
git diff --check
```

With synthetic data, upload a signed agreement as CEO or Manager and enter its agreed final-balance due date. Verify the sale and agreement history show that date. For a confirmed, unsettled sale, verify the CEO and Manager dashboards show overdue only after that date in Sri Lanka. A settled sale must contribute zero overdue; a historic agreement without a recorded date must remain in outstanding totals but not overdue totals. Confirm Admin, Staff and Representative cannot access the financial endpoint.

### Phase 19 dashboard period and chart verification

From the repository root in PowerShell, run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/admin-technical-dashboard.spec.ts tests/integration/ceo-business-dashboard.spec.ts tests/integration/manager-operations-dashboard.spec.ts tests/integration/staff-operations-dashboard.spec.ts tests/integration/sale-commission-policy-snapshot.spec.ts
npm.cmd run build
git diff --check
```

On each role dashboard, switch the comparison period between 7, 30 and 90 days. Confirm counts and bar lengths update, while current workflow totals remain unchanged. The text counts must remain readable without relying on the bars. An unsupported `days` query value should return 400 from an authorized role's dashboard API. The existing role restrictions must still apply.

### Phase 20 reservation notification verification

From the repository root in PowerShell, apply migration `0100` to the local database and run:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/reservation-notifications.spec.ts
npm.cmd run build
git diff --check
```

Using synthetic users, create a reservation expiring within 24 hours and trigger the local 15-minute scheduled job. Active CEO, Manager and Staff users should each receive one notification; Admin, Representative and disabled accounts should receive none. Repeating the job must not duplicate notifications. Check that each recipient can read and archive only their own notification, that the reservation link opens an authorized record, and that an archived notification stays hidden. Leave the notification page active for one minute to verify refresh; background the tab to verify it stops polling while hidden.

### Phase 20 notification retention verification

From the repository root in PowerShell, run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/notification-retention.spec.ts
npm.cmd run build
git diff --check
```

With the local HTTPS Worker running, invoke the daily schedule from another PowerShell terminal:

```powershell
Invoke-RestMethod -SkipCertificateCheck 'https://127.0.0.1:8787/cdn-cgi/local/scheduled?cron=0%200%20%2A%20%2A%20%2A&format=json'
```

Confirm that the scheduled handler completes and logs a notification cleanup count. The test verifies that a notification exactly 90 days old remains and an older one is removed. This local schedule does not configure production deployment.

### Phase 20 handover review notification verification

From the repository root in PowerShell, apply migration `0101` to the local database and run:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/handover-review-notifications.spec.ts tests/integration/reservation-notifications.spec.ts
npm.cmd run build
git diff --check
```

Submit a synthetic handover for review and invoke the local 15-minute scheduled job. The active CEO should see one notification linking to the sale's handover. Manager, Staff, Admin and Representative users should not see it. Repeat the job and confirm no duplicate appears. If the CEO account changes role, that notification must no longer be readable or actionable through the API.

### Phase 20 payment verification notification checks

From the repository root in PowerShell, apply migration `0102` to the local database and run:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/payment-verification-notifications.spec.ts tests/integration/handover-review-notifications.spec.ts tests/integration/reservation-notifications.spec.ts
npm.cmd run build
git diff --check
```

Record synthetic pending sale and customer-import payments, then invoke the local 15-minute scheduled job. Active CEO and Manager users should receive one alert per payment. Repeat the job and confirm no duplicates. Open the sale payment alert and the import payment alert; the latter should load the import reference and stage on the import payments page. Confirm Staff, Admin, Representative and disabled accounts do not receive or act on these alerts. Existing notifications must remain available after a payment decision until read, archived or past retention.

### Phase 20 Manager handover finalization approval alert checks

From the repository root in PowerShell, apply migration `0103` to the local database and run:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/handover-review-notifications.spec.ts
npm.cmd run build
git diff --check
```

With synthetic data, have a Manager approve a submitted handover review, then invoke the local 15-minute scheduled job. The CEO should receive one alert linking to the handover; Manager, Staff, Admin and Representative users should not. A repeated job must not duplicate it. If CEO finalization approval is recorded before the job, no new alert should be created. The approval action itself still follows the existing server-side handover rules and never bypasses full verified settlement.

### Phase 20 daily token cleanup checks

From the repository root in PowerShell, run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/notification-retention.spec.ts
npm.cmd run build
git diff --check
```

Invoke the daily local scheduled event using the command in the notification retention checklist. Confirm the log reports notification, password-reset and TOTP-challenge cleanup counts. The integration test checks that expired ephemeral tokens are removed, tokens at the expiry boundary remain until the next run, and invitation history remains intact. Invitation redemption still rejects expired invitations.

### Phase 20 unread navigation verification

From the repository root in PowerShell, run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/reservation-notifications.spec.ts tests/integration/handover-review-notifications.spec.ts
npm.cmd run build
git diff --check
```

Sign in as an authorized synthetic user with an unread notification. The account navigation should show its unread count on every protected page. Mark the notification read and confirm the count updates immediately; archive an unread notification and confirm it leaves the count. Keep a protected page visible for one minute after the scheduled job adds another notification and confirm the count refreshes. Hide the tab and confirm polling pauses. Admin and Representative accounts must not see the notification link or count.

### Phase 20 CEO approval alert checks

From the repository root in PowerShell, apply migration `0104` to the local database and run:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/handover-review-notifications.spec.ts tests/integration/reservation-notifications.spec.ts
npm.cmd run build
git diff --check
```

Using synthetic data, create a Manager vehicle-price proposal and a Manager sale draft requiring CEO approval. Invoke the local 15-minute scheduled job. Only the active CEO should receive the two alerts, linked to the corresponding vehicle and sale. Repeat the job to confirm deduplication. An already decided proposal or approved sale draft, an expired draft, and a proposal for an outdated vehicle version must not create a new alert. No transactional email is sent by this notification job.

### Phase 20 appointment email delivery status checks

From the repository root in PowerShell, run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/appointment-email.spec.ts
npm.cmd run build
git diff --check
```

As Admin, open `/account/email-delivery` and check the claimed, accepted and uncertain filters, pagination, attempt IDs, timestamps and Brevo acceptance IDs. The view must not show enquiry references, recipient addresses or customer details. Confirm CEO, Manager, Staff and Representative sessions cannot fetch `/api/account/email-delivery`. This view does not resend email; uncertain outcomes require Brevo reconciliation and later Admin authorization before a manual resend.

### Phase 20 appointment email manual retry checks

From the repository root in PowerShell, apply migration `0105` to the local database and run:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/appointment-email.spec.ts
npm.cmd run build
git diff --check
```

With synthetic records, make an appointment email attempt uncertain. Admin should see its attempt ID, reconcile against Brevo, enter a nonacceptance case/reference and reason, and authorize one manual resend. CEO, Manager or Staff may then press **Resend confirmation manually** on the current confirmed appointment. Check that attempt 1 remains uncertain and attempt 2 records its own status, that repeat clicks do not send a duplicate, and that an accepted or still-claimed attempt cannot be authorized. Confirm Admin's technical view does not reveal recipient or enquiry details; no resend occurs automatically.

### Phase 20 invitation email delivery status checks

From the repository root in PowerShell, apply migration `0106` locally and run:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/redeem-invitation.spec.ts
npm.cmd run build
git diff --check
```

With synthetic invitations, check an accepted send and a simulated uncertain send. As Admin, open `/account/email-delivery` and review **Account invitations**: status filters, timestamps and accepted Brevo IDs should appear, but no recipient email or account identity. Other roles must be denied `/api/account/invitation-email-delivery`. The view must not resend invitation emails.

### Phase 20 password-reset email delivery status checks

From the repository root in PowerShell, apply migration `0107` locally and run:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/unit/password-reset-email.spec.ts tests/integration/redeem-invitation.spec.ts
npm.cmd run build
git diff --check
```

With synthetic reset requests, check accepted and uncertain sends. Admin should see statuses, attempt IDs, timestamps and accepted Brevo IDs under **Password resets** at `/account/email-delivery`, without recipient or account details. CEO, Manager, Staff and Representative must be denied `/api/account/password-reset-email-delivery`. The public reset request must return the same generic response for known and unknown accounts, and the technical view must not trigger a resend.

### Phase 20 invitation email manual retry checks

From the repository root in PowerShell, apply migration `0108` locally and run:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/redeem-invitation.spec.ts
npm.cmd run build
git diff --check
```

With a synthetic invitation email whose acceptance is uncertain, confirm Admin cannot replace its link until Brevo confirms nonacceptance. Admin then enters an evidence reference and reason at `/account/email-delivery` and authorizes a replacement. Check the authorization is recorded once, an Admin manually replaces the link from Manage accounts, the previous link is invalid, and no email is sent automatically. A claimed or accepted attempt must not be authorized. Other roles must be denied the authorization endpoint, and the technical delivery page must not reveal recipient or account details.

### Phase 20 notification visibility consistency checks

From the repository root in PowerShell, run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/reservation-notifications.spec.ts tests/integration/handover-review-notifications.spec.ts tests/integration/payment-verification-notifications.spec.ts
npm.cmd run build
git diff --check
```

The integration test adds a notification whose target record does not exist. It must be absent from the list and unread badge, and its read action must fail. In the browser, check that a normal notification appears in both list and badge, then marking it read removes it from the badge. No schema migration is needed for this change.

### Phase 20 password-reset retry reconciliation checks

From the repository root in PowerShell, apply migration `0109` locally and run:

```powershell
npm.cmd exec -- wrangler d1 migrations apply DB --config wrangler.local.jsonc --local
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- tests/integration/redeem-invitation.spec.ts tests/unit/password-reset-email.spec.ts tests/unit/password-reset-endpoint.spec.ts
npm.cmd run build
git diff --check
```

With synthetic accounts and a mocked uncertain Brevo result, repeat a password-reset request. The public response must remain generic and no second email may be sent. As Admin, reconcile the attempt with Brevo, record nonacceptance evidence and a reason at `/account/email-delivery`, and authorize one later request. Confirm the authorization is audited, a later request can send one new link, and the technical page never reveals an account ID, address or token. A claimed or accepted attempt cannot be authorized; other roles cannot access the authorization endpoint. Existing historical delivery rows without an account link remain visible but cannot be authorized through this control.

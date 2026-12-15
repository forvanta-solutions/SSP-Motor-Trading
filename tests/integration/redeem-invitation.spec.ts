import { Buffer } from 'node:buffer'
import { createHmac } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { accountDeactivations } from '../../database/schema/account-deactivations'
import { accountPasswordChanges } from '../../database/schema/account-password-changes'
import { accountPhoneChanges } from '../../database/schema/account-phone-changes'
import { branches } from '../../database/schema/branches'
import { businessAuditEvents } from '../../database/schema/business-audit-events'
import { customers } from '../../database/schema/customers'
import { sales } from '../../database/schema/sales'
import { saleDraftDecisions } from '../../database/schema/sale-draft-decisions'
import { saleAgreements } from '../../database/schema/sale-agreements'
import { saleImportPaymentTransfers } from '../../database/schema/sale-import-payment-transfers'
import { approveImportPaymentTransfer } from '../../server/services/sales/approve-import-payment-transfer'
import { decideSaleDraft } from '../../server/services/sales/decide-sale-draft'
import { recordSaleAgreement } from '../../server/services/sales/record-sale-agreement'
import { createDirectSaleDraft } from '../../server/services/sales/create-direct-sale-draft'
import { createLinkedImportSaleDraft } from '../../server/services/sales/create-linked-import-sale-draft'
import { expireSaleDrafts } from '../../server/services/sales/expire-sale-drafts'
import { cancelSaleDraft } from '../../server/services/sales/cancel-sale-draft'
import { saleInvoices, saleInvoiceVersions } from '../../database/schema/sale-invoices'
import { saleInvoicePaymentPlans } from '../../database/schema/sale-invoice-payment-plans'
import { confirmSale } from '../../server/services/sales/confirm-sale'
import { findSaleInvoiceVersion } from '../../server/services/sales/find-sale-invoice-version'
import { requestSalePriceRevision } from '../../server/services/sales/request-sale-price-revision'
import { approveSalePriceRevision } from '../../server/services/sales/approve-sale-price-revision'
import { recordPriceRevisionEvidence } from '../../server/services/sales/record-price-revision-evidence'
import { rejectSalePriceRevision } from '../../server/services/sales/reject-sale-price-revision'
import { authorizeSaleCancellation } from '../../server/services/sales/authorize-sale-cancellation'
import { finalizeSaleCancellation, readSaleCancellationSettlement } from '../../server/services/sales/finalize-sale-cancellation'
import { salePayments } from '../../database/schema/sale-payments'
import { recordSalePayment } from '../../server/services/sales/record-sale-payment'
import { decideSalePayment } from '../../server/services/sales/decide-sale-payment'
import { saleVerifiedPaymentTotals } from '../../server/services/sales/sale-verified-payment-totals'
import { vehicleSaleFinancialStatus } from '../../server/services/sales/sale-financial-status'
import { readSalePaymentStatement } from '../../server/services/sales/read-sale-payment-statement'
import { renderPaymentStatement } from '../../server/services/documents/render-payment-statement'
import { readImportPaymentStatement } from '../../server/services/imports/read-import-payment-statement'
import { readRefundVoucher } from '../../server/services/payments/read-refund-voucher'
import { paymentRefundExecutions, paymentRefunds } from '../../database/schema/payment-refunds'
import { authorizePaymentRefund } from '../../server/services/payments/authorize-payment-refund'
import { recordRefundExecution } from '../../server/services/payments/record-refund-execution'
import { decidePaymentRefund } from '../../server/services/payments/decide-payment-refund'
import { paymentCorrections } from '../../database/schema/payment-corrections'
import { recordPaymentCorrection } from '../../server/services/payments/record-payment-correction'
import { salePaymentDecisions } from '../../database/schema/sale-payment-decisions'
import { saleDraftStatusAt } from '../../server/services/sales/sale-draft-status'
import { convertReservationToSale } from '../../server/services/sales/convert-reservation-to-sale'
import { createDirectSaleDraftSchema } from '../../shared/validation/sale'
import { quotationRevisions } from '../../database/schema/quotation-revisions'
import { quotationDecisions } from '../../database/schema/quotation-decisions'
import { quotationDocumentSnapshots } from '../../database/schema/quotation-document-snapshots'
import { quotations } from '../../database/schema/quotations'
import { createQuotationDraft } from '../../server/services/quotations/create-quotation-draft'
import { captureQuotationDocument } from '../../server/services/quotations/capture-quotation-document'
import { cancelQuotation } from '../../server/services/quotations/cancel-quotation'
import { quotationStatusAt } from '../../server/services/quotations/quotation-status'
import { createQuotationRevision } from '../../server/services/quotations/create-quotation-revision'
import { decideQuotation } from '../../server/services/quotations/decide-quotation'
import { createQuotationDraftSchema } from '../../shared/validation/quotation'
import { customerIdDocuments } from '../../database/schema/customer-id-documents'
import { reservations } from '../../database/schema/reservations'
import { vehicleImports } from '../../database/schema/vehicle-imports'
import { customerImportTerms } from '../../database/schema/customer-import-terms'
import { customerImportFinalPrices } from '../../database/schema/customer-import-final-prices'
import { approveCustomerImportFinalPrice } from '../../server/services/imports/approve-customer-import-final-price'
import { changeImportHold } from '../../server/services/imports/change-import-hold'
import { cancelImport } from '../../server/services/imports/cancel-import'
import { revokeImportTracking } from '../../server/services/imports/revoke-import-tracking'
import { customerImportAgreements } from '../../database/schema/customer-import-agreements'
import { importPayments } from '../../database/schema/import-payments'
import { importPaymentDecisions } from '../../database/schema/import-payment-decisions'
import { decideImportPayment } from '../../server/services/imports/decide-import-payment'
import { recordImportPayment } from '../../server/services/imports/record-import-payment'
import { recordCustomerImportAgreement } from '../../server/services/imports/record-customer-import-agreement'
import { decideImportOrder } from '../../server/services/imports/decide-import-order'
import { createCustomerImport } from '../../server/services/imports/create-customer-import'
import { importBillOfLadingDecisions } from '../../database/schema/import-bill-of-lading-decisions'
import { importShipments } from '../../database/schema/import-shipments'
import { decideImportBillOfLading } from '../../server/services/imports/decide-import-bill-of-lading'
import { recordImportShipment } from '../../server/services/imports/record-import-shipment'
import { recordSriLankaArrival } from '../../server/services/imports/record-sri-lanka-arrival'
import { recordCustomsClearance } from '../../server/services/imports/record-customs-clearance'
import { releaseCompanyStockImport } from '../../server/services/imports/release-company-stock-import'
import { releaseCancelledCustomerImport } from '../../server/services/imports/release-cancelled-customer-import'
import { recordImportPurchase } from '../../server/services/imports/record-import-purchase'
import { formatColomboDateInput } from '../../shared/time/colombo'
import { createReservation } from '../../server/services/reservations/create-reservation'
import { cancelReservation } from '../../server/services/reservations/cancel-reservation'
import { extendReservation } from '../../server/services/reservations/extend-reservation'
import { expireReservations } from '../../server/services/reservations/expire-reservations'
import { queueExpiryReminders } from '../../server/services/reservations/queue-expiry-reminders'
import { reservationExpiryReminders } from '../../database/schema/reservation-expiry-reminders'
import { registerCustomer } from '../../server/services/customers/register-customer'
import { customerIdentitySchema } from '../../shared/validation/customer-identity'
import { vehicles } from '../../database/schema/vehicles'
import { vehicleAllocations } from '../../database/schema/vehicle-allocations'
import { vehiclePhotos } from '../../database/schema/vehicle-photos'
import { registerVehicle } from '../../server/services/inventory/register-vehicle'
import { editVehicle } from '../../server/services/inventory/edit-vehicle'
import { recordBranchArrival } from '../../server/services/inventory/record-branch-arrival'
import { setVehiclePrice } from '../../server/services/inventory/set-vehicle-price'
import { setVehiclePublication } from '../../server/services/inventory/set-vehicle-publication'
import { proposeVehiclePrice } from '../../server/services/inventory/propose-vehicle-price'
import { decideVehiclePriceProposal } from '../../server/services/inventory/decide-vehicle-price-proposal'
import { vehicleApprovedPrices } from '../../database/schema/vehicle-approved-prices'
import { vehiclePriceProposals } from '../../database/schema/vehicle-price-proposals'
import { invitationEmailAcceptances } from '../../database/schema/invitation-email-acceptances'
import { passwordResetLifetimeMs, passwordResetTokens } from '../../database/schema/password-reset-tokens'
import { totpEnrollmentChallenges } from '../../database/schema/totp-enrollment-challenges'
import { userInvitations } from '../../database/schema/user-invitations'
import { userRecoveryCodes } from '../../database/schema/user-recovery-codes'
import { sessionLifetimeMs, userSessions } from '../../database/schema/user-sessions'
import { userTotp } from '../../database/schema/user-totp'
import { users } from '../../database/schema/users'
import { createInvitationToken } from '../../server/services/auth/invitation-token'
import { deactivateAccount } from '../../server/services/auth/deactivate-account'
import { changePassword } from '../../server/services/auth/change-password'
import { changePhone } from '../../server/services/auth/change-phone'
import { issueInvitationEmail } from '../../server/services/auth/issue-invitation-email'
import { authorizeInvitationEmailRetry } from '../../server/services/auth/authorize-invitation-email-retry'
import { authorizePasswordResetEmailRetry } from '../../server/services/auth/authorize-password-reset-email-retry'
import { readInvitationEmailDelivery } from '../../server/services/notifications/read-invitation-email-delivery'
import { readPasswordResetEmailDelivery } from '../../server/services/notifications/read-password-reset-email-delivery'
import { inviteAccount } from '../../server/services/auth/invite-account'
import { recordInvitationEmailAcceptance } from '../../server/services/auth/record-invitation-email-acceptance'
import { replaceAccountInvitation, revokeAccountInvitation } from '../../server/services/auth/manage-invitation'
import { hashPassword, verifyPassword } from '../../server/services/auth/password'
import { redeemInvitation } from '../../server/services/auth/redeem-invitation'
import { consumeRecoveryCode, issueRecoveryCodes } from '../../server/services/auth/recovery-codes'
import { redeemPasswordReset } from '../../server/services/auth/redeem-password-reset'
import { passwordResetReply, requestPasswordReset } from '../../server/services/auth/request-password-reset'
import { bootstrapAdmin } from '../../server/services/auth/bootstrap-admin'
import { verifyLogin } from '../../server/services/auth/verify-login'
import { confirmTotpEnrollment } from '../../server/services/auth/confirm-totp-enrollment'
import { issueTotpEnrollmentChallenge } from '../../server/services/auth/issue-totp-enrollment-challenge'
import { digestOpaqueToken, generateOpaqueToken } from '../../server/services/auth/opaque-token'
import { resolveSession, revokeSession } from '../../server/services/auth/session'
import { signIn } from '../../server/services/auth/sign-in'
import { startTotpEnrollment } from '../../server/services/auth/start-totp-enrollment'
import { decryptTotpSecret, importTotpEncryptionKey } from '../../server/services/auth/totp-secret'
import { verifyLoginTotp } from '../../server/services/auth/verify-login-totp'

let emulator: Miniflare | undefined
let db: ReturnType<typeof drizzle>

beforeAll(async () => {
  emulator = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: 'export default { fetch() { return new Response("test") } }',
    d1Databases: ['DB'],
  }))

  const binding = await emulator.getD1Database('DB')
  db = drizzle(binding)

  const directory = new URL('../../database/migrations/', import.meta.url)
  const files = (await readdir(directory)).filter(file => file.endsWith('.sql')).sort()

  for (const file of files) {
    const migration = await readFile(new URL(file, directory), 'utf8')
    const statements = migration
      .split('--> statement-breakpoint')
      .map(statement => statement.trim())
      .filter(Boolean)

    await binding.batch(statements.map(statement => binding.prepare(statement)))
  }
}, 30_000)

afterAll(async () => {
  await emulator?.dispose()
})

async function createFixture(state: 'valid' | 'expired' | 'revoked') {
  const userId = crypto.randomUUID()
  const invitationId = crypto.randomUUID()
  const now = Date.now()
  const invitation = await createInvitationToken(
    state === 'expired' ? now - 25 * 60 * 60 * 1000 : now,
  )

  await db.insert(users).values({
    id: userId,
    name: 'Synthetic user',
    username: `test-${userId}`,
    email: `${userId}@example.test`,
    phone: '0000000000',
    role: 'staff',
  })

  await db.insert(userInvitations).values({
    id: invitationId,
    userId,
    tokenDigest: invitation.tokenDigest,
    createdAt: invitation.createdAt,
    expiresAt: invitation.expiresAt,
    revokedAt: state === 'revoked' ? now : null,
  })

  return { userId, invitationId, token: invitation.token }
}

it('enforces customer identity uniqueness in D1', async () => {
  const customer = {
    id: crypto.randomUUID(),
    reference: 'CUS-900001',
    name: 'Synthetic customer',
    phone: '+94000000001',
    email: 'customer@example.test',
    identityType: 'passport' as const,
    identityNumber: 'TEST-PASSPORT-01',
  }
  await db.insert(customers).values(customer)

  const anotherCustomer = {
    ...customer,
    id: crypto.randomUUID(),
    reference: 'CUS-900002',
    phone: '+94000000002',
    email: 'other-customer@example.test',
    identityNumber: 'TEST-PASSPORT-02',
  }
  await expect(db.insert(customers).values({ ...anotherCustomer, phone: customer.phone }).run()).rejects.toThrow()
  await expect(db.insert(customers).values({ ...anotherCustomer, email: ' CUSTOMER@EXAMPLE.TEST ' }).run()).rejects.toThrow()
  await expect(db.insert(customers).values({ ...anotherCustomer, identityNumber: ' test-passport-01 ' }).run()).rejects.toThrow()

  await db.insert(customers).values(anotherCustomer)
  expect(await db.select({ id: customers.id }).from(customers).where(eq(customers.email, anotherCustomer.email))).toHaveLength(1)
})

it('registers one customer and one audit event for competing normalized phone numbers', async () => {
  const { userId: actorId } = await createFixture('valid')
  const registrations = ['0770000003', '+94 77 000 0003'].map((phone, index) =>
    customerIdentitySchema.parse({
      name: 'Synthetic registration',
      email: `registration-${index}@example.test`,
      identityType: 'passport',
      identityNumber: `TEST-REGISTRATION-${index}`,
      phone,
    }))
  const results = await Promise.allSettled(registrations.map(identity => registerCustomer(db, actorId, identity)))
  const successful = results.filter(result => result.status === 'fulfilled')
  expect(successful).toHaveLength(1)
  const winner = successful[0]?.value
  expect(winner?.reference).toMatch(/^CUS-\d{6}$/)
  expect(await db.select({ id: customers.id }).from(customers).where(eq(customers.phone, '+94770000003')))
    .toEqual([{ id: winner?.id }])
  expect(await db.select().from(businessAuditEvents).where(eq(businessAuditEvents.actorId, actorId)))
    .toMatchObject([{ entityType: 'customer', entityId: winner?.id, action: 'register' }])
})

it('creates one direct sale and allocation for competing draft requests and records required CEO decisions', async ({ onTestFinished }) => {
  const { userId } = await createFixture('valid')
  const now = Date.now()
  const sessionId = crypto.randomUUID()
  const branchId = crypto.randomUUID()
  await db.update(users).set({ activatedAt: now, passwordHash: 'synthetic fixture' }).where(eq(users.id, userId))
  await db.insert(userSessions).values({
    id: sessionId, userId, tokenDigest: await digestOpaqueToken(generateOpaqueToken()),
    createdAt: now, expiresAt: now + sessionLifetimeMs,
  })
  await db.insert(branches).values({ id: branchId, name: 'Synthetic sales branch' })
  const vehicle = await registerVehicle(db, userId, { branchId, make: 'Synthetic', model: 'Sale fixture' })
  const customer = await registerCustomer(db, userId, {
    name: 'Synthetic sale customer', phone: '+94771234081',
    email: 'sale-fixture@example.test', identityType: 'passport', identityNumber: 'TEST-SALE-DRAFT',
  })
  const draft = {
    customerId: customer.id, vehicleId: vehicle.id, sellingPrice: '40000000', finalSettlementSource: 'both',
  }
  expect(createDirectSaleDraftSchema.safeParse({ ...draft, sellingPrice: '30000000' }).success).toBe(false)
  const input = createDirectSaleDraftSchema.parse(draft)
  const priceId = crypto.randomUUID()
  await db.insert(vehicleApprovedPrices).values({
    id: priceId, vehicleId: vehicle.id, vehicleVersion: 1, amountMinor: 4_100_000_000,
    approvedBy: userId, approvedAt: now, reason: 'Synthetic approved price',
  })
  expect(await createDirectSaleDraft(db, sessionId, input)).toBeNull()
  await db.update(users).set({ role: 'manager' }).where(eq(users.id, userId))

  const attempts = await Promise.all([
    createDirectSaleDraft(db, sessionId, input),
    createDirectSaleDraft(db, sessionId, input),
  ])
  const winner = attempts.find(result => result !== null)
  if (!winner) throw new Error('Expected one direct sale draft')
  expect(attempts.filter(Boolean)).toHaveLength(1)
  expect(winner.reference).toMatch(/^SAL-\d{4}-\d{6}$/)
  const rows = await db.select().from(sales).where(eq(sales.vehicleId, vehicle.id))
  expect(rows).toMatchObject([{
    id: winner.id, status: 'draft', createdByRole: 'manager', approvedVehiclePriceId: priceId,
    sellingPriceMinor: 4_000_000_000, downPaymentMinor: 3_500_000_000,
  }])
  expect(rows[0]?.createdAt).toBe(winner.expiresAt - 24 * 60 * 60 * 1000)
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicle.id)))
    .toMatchObject([{ ownerType: 'sale', ownerId: winner.id }])
  expect(await db.select().from(businessAuditEvents).where(eq(businessAuditEvents.entityId, winner.id)))
    .toMatchObject([{ action: 'create_direct_draft', actorId: userId }])
  expect(await expireSaleDrafts(db, winner.expiresAt - 1)).toEqual({ expired: 0, released: 0 })
  expect(await expireSaleDrafts(db, winner.expiresAt)).toEqual({ expired: 1, released: 1 })
  expect(await db.select().from(sales).where(eq(sales.id, winner.id)).get()).toMatchObject({ status: 'expired' })
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicle.id))).toHaveLength(0)

  const replacementOwnerId = crypto.randomUUID()
  await db.insert(vehicleAllocations).values({
    vehicleId: vehicle.id, ownerType: 'sale', ownerId: replacementOwnerId, acquiredAt: winner.expiresAt,
  })
  expect(await expireSaleDrafts(db, winner.expiresAt)).toEqual({ expired: 0, released: 0 })
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicle.id)).get())
    .toMatchObject({ ownerType: 'sale', ownerId: replacementOwnerId })

  await db.delete(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicle.id))
  const nextDraft = await createDirectSaleDraft(db, sessionId, input)
  if (!nextDraft) throw new Error('Expected a new sale draft after expiry')
  const cancellations = await Promise.all([
    cancelSaleDraft(db, sessionId, nextDraft.id, 'Synthetic cancellation'),
    cancelSaleDraft(db, sessionId, nextDraft.id, 'Synthetic cancellation'),
  ])
  expect(cancellations.filter(Boolean)).toEqual([{ id: nextDraft.id, status: 'cancelled' }])
  expect(await db.select().from(sales).where(eq(sales.id, nextDraft.id)).get()).toMatchObject({ status: 'cancelled' })
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicle.id))).toHaveLength(0)
  expect(await db.select().from(businessAuditEvents).where(and(
    eq(businessAuditEvents.entityId, nextDraft.id),
    eq(businessAuditEvents.action, 'cancel_draft'),
  ))).toMatchObject([{ reason: 'Synthetic cancellation', actorId: userId }])
  const finalDraft = await createDirectSaleDraft(db, sessionId, input)
  if (!finalDraft) throw new Error('Expected a new sale draft after cancellation')
  expect(await cancelSaleDraft(db, sessionId, nextDraft.id, 'Repeated cancellation')).toBeNull()
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicle.id)).get())
    .toMatchObject({ ownerType: 'sale', ownerId: finalDraft.id })
  const managerDecision = { version: 1, kind: 'manager_draft', decision: 'approve', reason: 'Synthetic review' } as const
  const agreement = {
    id: crypto.randomUUID(), saleId: finalDraft.id, saleVersion: 1, previousUploadVersion: 0,
    signedAt: now, finalBalanceDueDate: '2026-12-31', objectKey: 'sale-agreements/synthetic-first.pdf', sizeBytes: 100,
  }
  const uploads = await Promise.all([
    recordSaleAgreement(db, sessionId, agreement),
    recordSaleAgreement(db, sessionId, {
      ...agreement, id: crypto.randomUUID(), objectKey: 'sale-agreements/synthetic-competing.pdf',
    }),
  ])
  expect(uploads.filter(Boolean)).toEqual([{ uploadVersion: 1, signedAt: now, finalBalanceDueDate: '2026-12-31' }])
  expect(await recordSaleAgreement(db, sessionId, {
    ...agreement, id: crypto.randomUUID(), previousUploadVersion: 1, objectKey: 'sale-agreements/synthetic-second.pdf',
  })).toEqual({ uploadVersion: 2, signedAt: now, finalBalanceDueDate: '2026-12-31' })
  expect(await db.select().from(saleAgreements).where(eq(saleAgreements.saleId, finalDraft.id))
    .orderBy(saleAgreements.uploadVersion))
    .toMatchObject([{ saleVersion: 1, uploadVersion: 1 }, { saleVersion: 1, uploadVersion: 2 }])
  expect(await decideSaleDraft(db, sessionId, finalDraft.id, managerDecision)).toBeNull()
  onTestFinished(async () => {
    await db.update(users).set({ role: 'staff' }).where(eq(users.id, userId))
  })
  await db.update(users).set({ role: 'ceo' }).where(eq(users.id, userId))
  await db.update(userSessions).set({ mfaVerifiedAt: now }).where(eq(userSessions.id, sessionId))
  expect(await decideSaleDraft(db, sessionId, finalDraft.id, { ...managerDecision, version: 2 })).toBeNull()
  const approvals = await Promise.all([
    decideSaleDraft(db, sessionId, finalDraft.id, managerDecision),
    decideSaleDraft(db, sessionId, finalDraft.id, managerDecision),
  ])
  expect(approvals.filter(Boolean)).toHaveLength(1)
  const priceDecision = { ...managerDecision, kind: 'negotiated_price' } as const
  expect(await decideSaleDraft(db, sessionId, finalDraft.id, priceDecision)).toMatchObject({ kind: 'negotiated_price', decision: 'approve' })
  expect(await db.select().from(saleDraftDecisions).where(eq(saleDraftDecisions.saleId, finalDraft.id))).toHaveLength(2)
  expect(await db.select().from(sales).where(eq(sales.id, finalDraft.id)).get()).toMatchObject({ status: 'draft', version: 1 })
  expect(await db.select().from(vehicleApprovedPrices).where(eq(vehicleApprovedPrices.id, priceId)).get())
    .toMatchObject({ amountMinor: 4_100_000_000 })

  expect(await confirmSale(db, sessionId, finalDraft.id, 1)).toBeNull()
  expect(await db.select().from(saleInvoices).where(eq(saleInvoices.saleId, finalDraft.id))).toHaveLength(0)
  await db.update(customers).set({ address: 'Synthetic invoice address' }).where(eq(customers.id, customer.id))
  await db.insert(customerIdDocuments).values({
    id: crypto.randomUUID(), customerId: customer.id, version: 1, objectKey: 'synthetic-sale-customer-id.pdf',
    sizeBytes: 100, submittedBy: userId, submittedAt: now,
  })
  await db.update(vehicles).set({ chassis: 'SYNTHETIC-SALE-CHASSIS', branchArrivedAt: now }).where(eq(vehicles.id, vehicle.id))
  const confirmations = await Promise.all([
    confirmSale(db, sessionId, finalDraft.id, 1),
    confirmSale(db, sessionId, finalDraft.id, 1),
  ])
  expect(confirmations.filter(Boolean)).toEqual([{ saleId: finalDraft.id, invoiceReference: expect.stringMatching(/^INV-\d{4}-\d{6}$/) }])
  await db.update(customers).set({ address: 'Updated synthetic address' }).where(eq(customers.id, customer.id))
  expect(await db.select({
    version: saleInvoiceVersions.version, address: saleInvoiceVersions.customerAddress,
    amount: saleInvoiceVersions.sellingPriceMinor,
  }).from(saleInvoices).innerJoin(saleInvoiceVersions, eq(saleInvoiceVersions.invoiceId, saleInvoices.id))
    .where(eq(saleInvoices.saleId, finalDraft.id)))
    .toEqual([{ version: 1, address: 'Synthetic invoice address', amount: 4_000_000_000 }])
  const original = await db.select({ snapshot: saleInvoiceVersions }).from(saleInvoices)
    .innerJoin(saleInvoiceVersions, eq(saleInvoiceVersions.invoiceId, saleInvoices.id))
    .where(eq(saleInvoices.saleId, finalDraft.id)).get()
  if (!original) throw new Error('Expected the original invoice snapshot')
  expect(await db.select().from(saleInvoicePaymentPlans)
    .where(eq(saleInvoicePaymentPlans.invoiceVersionId, original.snapshot.id)).get()).toMatchObject({
    advanceMinor: 0, downPaymentMinor: 3_500_000_000, finalSettlementSource: 'both',
  })
  await db.insert(saleInvoiceVersions).values({
    ...original.snapshot, id: crypto.randomUUID(), version: 2,
    sellingPriceMinor: 4_050_000_000, revisionReason: 'Synthetic approved revision',
  })
  const latestInvoice = await findSaleInvoiceVersion(db, finalDraft.id)
  expect(latestInvoice).toMatchObject({
    version: 2, sellingPriceMinor: 4_050_000_000, previousSellingPriceMinor: 4_000_000_000,
  })
  expect(await findSaleInvoiceVersion(db, finalDraft.id, 1)).toMatchObject({
    reference: latestInvoice?.reference, version: 1, sellingPriceMinor: 4_000_000_000, previousSellingPriceMinor: null,
  })
  expect(await findSaleInvoiceVersion(db, finalDraft.id, 3)).toBeUndefined()
  const revisionRequest = {
    invoiceVersion: 2, sellingPriceMinor: 4_200_000_000, downPaymentMinor: 3_500_000_000,
    finalSettlementSource: 'both', reason: 'Synthetic proposal for a third invoice version',
  } as const
  expect(await requestSalePriceRevision(db, sessionId, finalDraft.id, { ...revisionRequest, invoiceVersion: 1 })).toBeNull()
  const requested = await requestSalePriceRevision(db, sessionId, finalDraft.id, revisionRequest)
  if (!requested) throw new Error('Expected a price revision request')
  expect(requested.invoiceVersion).toBe(2)
  const evidence = {
    id: crypto.randomUUID(), saleId: finalDraft.id, requestId: requested.id,
    objectKey: 'sale-price-revision-evidence/synthetic-agreement.pdf', sizeBytes: 100,
  }
  expect(await recordPriceRevisionEvidence(db, sessionId, { ...evidence, saleId: nextDraft.id })).toBeNull()
  expect(await recordPriceRevisionEvidence(db, sessionId, evidence))
    .toMatchObject({ id: evidence.id, requestId: requested.id })
  expect(await db.select().from(businessAuditEvents).where(eq(businessAuditEvents.id, evidence.id)).get())
    .toMatchObject({ entityId: finalDraft.id, action: 'submit_price_revision_evidence', actorId: userId })
  const rejections = await Promise.all([
    rejectSalePriceRevision(db, sessionId, finalDraft.id, requested.id, 'Synthetic rejection'),
    rejectSalePriceRevision(db, sessionId, finalDraft.id, requested.id, 'Competing synthetic rejection'),
  ])
  expect(rejections.filter(Boolean)).toEqual([{ requestId: requested.id, decision: 'reject' }])
  expect(await recordPriceRevisionEvidence(db, sessionId, { ...evidence, id: crypto.randomUUID() })).toBeNull()
  expect(await findSaleInvoiceVersion(db, finalDraft.id)).toMatchObject({ version: 2, sellingPriceMinor: 4_050_000_000 })
  expect(await db.select().from(sales).where(eq(sales.id, finalDraft.id)).get())
    .toMatchObject({ sellingPriceMinor: 4_000_000_000, downPaymentMinor: 3_500_000_000 })
  expect(await cancelSaleDraft(db, sessionId, finalDraft.id, 'Synthetic cancellation after confirmation')).toBeNull()
  await expireSaleDrafts(db, finalDraft.expiresAt)
  expect(await db.select({ status: saleDraftStatusAt(finalDraft.expiresAt) }).from(sales)
    .where(eq(sales.id, finalDraft.id)).get()).toEqual({ status: 'confirmed' })
  const downPayment = {
    submissionId: crypto.randomUUID(), stage: 'down_payment', payer: 'customer', method: 'cash',
    amountMinor: 2_000_000_000, paymentDate: formatColomboDateInput(Date.now()),
  } as const
  const recordedPayments = await Promise.all([
    recordSalePayment(db, sessionId, finalDraft.id, downPayment),
    recordSalePayment(db, sessionId, finalDraft.id, { ...downPayment, submissionId: crypto.randomUUID() }),
  ])
  expect(recordedPayments.filter(Boolean)).toHaveLength(1)
  const winningPayment = recordedPayments.find(Boolean)
  if (!winningPayment) throw new Error('Expected one cash down payment')
  expect(await recordSalePayment(db, sessionId, finalDraft.id, {
    ...downPayment, submissionId: winningPayment.id, amountMinor: 100,
  })).toBeNull()
  const finalPayment = { ...downPayment, stage: 'final_balance', amountMinor: 200_000_000 } as const
  const customerFinalPayment = await recordSalePayment(db, sessionId, finalDraft.id, {
    ...finalPayment, submissionId: crypto.randomUUID(),
  })
  if (!customerFinalPayment) throw new Error('Expected a pending customer final payment')
  const financePayment = await recordSalePayment(db, sessionId, finalDraft.id, {
    ...finalPayment, submissionId: crypto.randomUUID(), payer: 'finance_company', payerName: 'Synthetic Finance',
  })
  if (!financePayment) throw new Error('Expected a pending finance company payment')
  expect(await db.select().from(salePayments).where(eq(salePayments.saleId, finalDraft.id))).toHaveLength(3)
  const chequePayment = { ...finalPayment, submissionId: crypto.randomUUID(), method: 'cheque', amountMinor: 100 } as const
  expect(await recordSalePayment(db, sessionId, finalDraft.id, chequePayment)).toBeNull()
  const evidenceKey = 'sale-payment-evidence/synthetic-cheque.pdf'
  const cheque = await recordSalePayment(db, sessionId, finalDraft.id, chequePayment, evidenceKey)
  if (!cheque) throw new Error('Expected a pending cheque payment')
  expect(await db.select().from(salePayments).where(eq(salePayments.id, chequePayment.submissionId)).get())
    .toMatchObject({ method: 'cheque', evidenceObjectKey: evidenceKey, status: 'pending' })
  const verification = { decision: 'verify', reason: 'Synthetic cash verified' } as const
  await db.update(users).set({ role: 'manager' }).where(eq(users.id, userId))
  expect(await decideSalePayment(db, sessionId, finalDraft.id, winningPayment.id, verification)).toBeNull()
  await db.update(users).set({ role: 'ceo' }).where(eq(users.id, userId))
  const paymentDecisions = await Promise.all([
    decideSalePayment(db, sessionId, finalDraft.id, winningPayment.id, verification),
    decideSalePayment(db, sessionId, finalDraft.id, winningPayment.id, verification),
  ])
  expect(paymentDecisions.filter(Boolean)).toEqual([{
    id: winningPayment.id, status: 'verified', receiptReference: winningPayment.reference.replace(/^PAY-/, 'REC-'),
  }])
  expect(await decideSalePayment(db, sessionId, finalDraft.id, customerFinalPayment.id, {
    decision: 'reject', reason: 'Synthetic cash rejected',
  })).toEqual({ id: customerFinalPayment.id, status: 'rejected', receiptReference: null })
  const descriptionCorrection = {
    submissionId: crypto.randomUUID(), paymentReference: winningPayment.reference,
    correctedDescription: 'Synthetic corrected description', reason: 'Synthetic description correction',
  }
  const correctionEvidence = 'payment-correction-evidence/synthetic-description.pdf'
  expect(await recordPaymentCorrection(db, sessionId, {
    ...descriptionCorrection, paymentReference: customerFinalPayment.reference,
  }, correctionEvidence)).toBeNull()
  expect(await recordPaymentCorrection(db, sessionId, descriptionCorrection, correctionEvidence))
    .toEqual({ id: descriptionCorrection.submissionId, kind: 'description' })
  expect(await recordPaymentCorrection(db, sessionId, descriptionCorrection, correctionEvidence)).toBeNull()
  expect(await db.select().from(paymentCorrections).where(eq(paymentCorrections.id, descriptionCorrection.submissionId)).get())
    .toMatchObject({ salePaymentId: winningPayment.id, amountDeltaMinor: 0, correctedDescription: descriptionCorrection.correctedDescription })
  expect(await saleVerifiedPaymentTotals(db, finalDraft.id)).toEqual({
    advanceMinor: 0, downPaymentMinor: 2_000_000_000, finalBalanceMinor: 0, totalMinor: 2_000_000_000,
    grossMinor: '2000000000', refundMinor: '0', correctionReductionMinor: '0',
  })
  const refund = {
    submissionId: crypto.randomUUID(), paymentReference: winningPayment.reference,
    amountMinor: 1_500_000_000, reason: 'Synthetic partial refund',
  }
  await db.update(users).set({ role: 'manager' }).where(eq(users.id, userId))
  expect(await authorizePaymentRefund(db, sessionId, refund)).toBeNull()
  await db.update(users).set({ role: 'ceo' }).where(eq(users.id, userId))
  expect(await authorizePaymentRefund(db, sessionId, { ...refund, paymentReference: customerFinalPayment.reference })).toBeNull()
  const refunds = await Promise.all([
    authorizePaymentRefund(db, sessionId, refund),
    authorizePaymentRefund(db, sessionId, { ...refund, submissionId: crypto.randomUUID() }),
  ])
  expect(refunds.filter(Boolean)).toEqual([{ id: expect.any(String), reference: expect.stringMatching(/^REF-/), status: 'authorized' }])
  expect(await db.select().from(paymentRefunds).where(eq(paymentRefunds.salePaymentId, winningPayment.id)))
    .toMatchObject([{ salePaymentId: winningPayment.id, importPaymentId: null, amountMinor: 1_500_000_000 }])
  const authorizedRefund = refunds.find(Boolean)
  if (!authorizedRefund) throw new Error('Expected an authorized refund')
  expect(await readRefundVoucher(db, authorizedRefund.id)).toBeNull()
  const execution = { method: 'bank_transfer', executionDate: formatColomboDateInput(Date.now()) } as const
  const verifyRefund = { decision: 'verify', reason: 'Synthetic execution verified' } as const
  expect(await decidePaymentRefund(db, sessionId, authorizedRefund.id, verifyRefund)).toBeNull()
  expect(await recordRefundExecution(db, sessionId, authorizedRefund.id, {
    ...execution, executionDate: '2000-01-01',
  }, 'refund-execution-evidence/synthetic-stale.pdf')).toBeNull()
  const executions = await Promise.all([
    recordRefundExecution(db, sessionId, authorizedRefund.id, execution, 'refund-execution-evidence/synthetic-first.pdf'),
    recordRefundExecution(db, sessionId, authorizedRefund.id, execution, 'refund-execution-evidence/synthetic-second.pdf'),
  ])
  expect(executions.filter(Boolean)).toEqual([{ id: authorizedRefund.id, status: 'executed' }])
  expect(await db.select().from(paymentRefundExecutions).where(eq(paymentRefundExecutions.refundId, authorizedRefund.id)).get())
    .toMatchObject({ method: 'bank_transfer', recordedBy: userId, evidenceObjectKey: expect.stringMatching(/^refund-execution-evidence\//) })
  const cancelRefund = { decision: 'cancel', reason: 'Synthetic cancellation before execution' } as const
  expect(await saleVerifiedPaymentTotals(db, finalDraft.id)).toMatchObject({ totalMinor: 2_000_000_000, refundMinor: '0' })
  expect(await decidePaymentRefund(db, sessionId, authorizedRefund.id, cancelRefund)).toBeNull()
  const refundDecisions = await Promise.all([
    decidePaymentRefund(db, sessionId, authorizedRefund.id, verifyRefund),
    decidePaymentRefund(db, sessionId, authorizedRefund.id, verifyRefund),
  ])
  expect(refundDecisions.filter(Boolean)).toEqual([{ id: authorizedRefund.id, decision: 'verify' }])
  expect(await readRefundVoucher(db, authorizedRefund.id)).toMatchObject({
    reference: authorizedRefund.reference, paymentReference: winningPayment.reference,
    saleReference: finalDraft.reference, importReference: null, amountMinor: refund.amountMinor, method: 'bank_transfer',
  })
  expect(await saleVerifiedPaymentTotals(db, finalDraft.id)).toEqual({
    advanceMinor: 0, downPaymentMinor: 500_000_000, finalBalanceMinor: 0, totalMinor: 500_000_000,
    grossMinor: '2000000000', refundMinor: '1500000000', correctionReductionMinor: '0',
  })
  const replacementPayment = await recordSalePayment(db, sessionId, finalDraft.id, { ...downPayment, submissionId: crypto.randomUUID() })
  if (!replacementPayment) throw new Error('Expected refund to reopen the down payment stage')
  expect(await decideSalePayment(db, sessionId, finalDraft.id, replacementPayment.id, verification))
    .toMatchObject({ status: 'verified' })
  expect(await saleVerifiedPaymentTotals(db, finalDraft.id)).toMatchObject({ downPaymentMinor: 2_500_000_000, grossMinor: '4000000000' })
  const remainingRefund = { ...refund, submissionId: crypto.randomUUID(), amountMinor: 500_000_000 }
  const cancellable = await authorizePaymentRefund(db, sessionId, remainingRefund)
  if (!cancellable) throw new Error('Expected a refund within the remaining amount')
  expect(await decidePaymentRefund(db, sessionId, cancellable.id, cancelRefund))
    .toEqual({ id: cancellable.id, decision: 'cancel' })
  expect(await recordRefundExecution(db, sessionId, cancellable.id, execution, 'refund-execution-evidence/synthetic-cancelled.pdf')).toBeNull()
  const reservedRefund = await authorizePaymentRefund(db, sessionId, { ...remainingRefund, submissionId: crypto.randomUUID() })
  if (!reservedRefund) throw new Error('Expected a new authorization after the previous refund was cancelled')
  expect(await decideSalePayment(db, sessionId, finalDraft.id, chequePayment.submissionId, verification)).toBeNull()
  expect(await decideSalePayment(db, sessionId, finalDraft.id, chequePayment.submissionId, {
    ...verification, chequeClearedDate: '2099-01-01',
  })).toBeNull()
  expect(await decideSalePayment(db, sessionId, finalDraft.id, chequePayment.submissionId, {
    ...verification, chequeClearedDate: chequePayment.paymentDate,
  })).toMatchObject({ status: 'verified', receiptReference: expect.stringMatching(/^REC-/) })
  expect(await db.select().from(salePaymentDecisions).where(eq(salePaymentDecisions.paymentId, chequePayment.submissionId)).get())
    .toMatchObject({ chequeClearedAt: Date.parse(`${chequePayment.paymentDate}T00:00:00+05:30`) })
  const bankPayment = { ...chequePayment, method: 'bank_transfer', submissionId: crypto.randomUUID() } as const
  const bank = await recordSalePayment(db, sessionId, finalDraft.id, bankPayment, 'sale-payment-evidence/synthetic-bank.pdf')
  if (!bank) throw new Error('Expected a pending bank transfer')
  expect(await decideSalePayment(db, sessionId, finalDraft.id, bank.id, verification))
    .toMatchObject({ status: 'verified', receiptReference: bank.reference.replace(/^PAY-/, 'REC-') })
  const reduction = {
    submissionId: crypto.randomUUID(), paymentReference: bank.reference,
    kind: 'amount', amountDeltaMinor: -25, reason: 'Synthetic amount correction',
  } as const
  expect(await recordPaymentCorrection(db, sessionId, {
    ...reduction, paymentReference: winningPayment.reference,
  }, 'payment-correction-evidence/synthetic-reserved.pdf')).toBeNull()
  expect(await recordPaymentCorrection(db, sessionId, reduction, 'payment-correction-evidence/synthetic-reduction.pdf'))
    .toMatchObject({ kind: 'amount' })
  expect(await authorizePaymentRefund(db, sessionId, {
    ...refund, submissionId: crypto.randomUUID(), paymentReference: bank.reference, amountMinor: 76,
  })).toBeNull()
  expect(await recordPaymentCorrection(db, sessionId, {
    ...reduction, submissionId: crypto.randomUUID(), kind: 'reversal', amountDeltaMinor: -75,
  }, 'payment-correction-evidence/synthetic-reversal.pdf')).toMatchObject({ kind: 'reversal' })
  expect(await saleVerifiedPaymentTotals(db, finalDraft.id)).toMatchObject({
    finalBalanceMinor: 100, correctionReductionMinor: '100',
  })
  const receivedBeforeCancellation = await recordSalePayment(db, sessionId, finalDraft.id, {
    ...finalPayment, submissionId: crypto.randomUUID(), amountMinor: 10,
  })
  if (!receivedBeforeCancellation) throw new Error('Expected a pending payment before sale cancellation')
  const cancellationAuthorizations = await Promise.all([
    authorizeSaleCancellation(db, sessionId, finalDraft.id, 'Synthetic confirmed cancellation'),
    authorizeSaleCancellation(db, sessionId, finalDraft.id, 'Competing synthetic cancellation'),
  ])
  expect(cancellationAuthorizations.filter(Boolean)).toEqual([{ saleId: finalDraft.id, status: 'cancellation_pending' }])
  expect(await db.select({ status: saleDraftStatusAt(finalDraft.expiresAt) }).from(sales)
    .where(eq(sales.id, finalDraft.id)).get()).toEqual({ status: 'cancellation_pending' })
  expect(await requestSalePriceRevision(db, sessionId, finalDraft.id, revisionRequest)).toBeNull()
  expect(await recordSalePayment(db, sessionId, finalDraft.id, {
    ...downPayment, submissionId: crypto.randomUUID(), amountMinor: 100,
  })).toBeNull()
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicle.id)).get())
    .toMatchObject({ ownerType: 'sale', ownerId: finalDraft.id })
  expect(await finalizeSaleCancellation(db, sessionId, finalDraft.id)).toBeNull()
  expect(await readSaleCancellationSettlement(db, finalDraft.id)).toEqual({
    pendingPayments: true, unsettledPayments: true, unresolvedRefunds: true,
  })
  expect(await decideSalePayment(db, sessionId, finalDraft.id, receivedBeforeCancellation.id, verification))
    .toMatchObject({ status: 'verified' })
  const finalRefunds = [reservedRefund]
  const paymentsToRefund = [
    { reference: replacementPayment.reference, amountMinor: downPayment.amountMinor },
    { reference: cheque.reference, amountMinor: chequePayment.amountMinor },
    { reference: receivedBeforeCancellation.reference, amountMinor: 10 },
  ]
  for (const payment of paymentsToRefund) {
    const authorization = await authorizePaymentRefund(db, sessionId, {
      ...refund, submissionId: crypto.randomUUID(), paymentReference: payment.reference, amountMinor: payment.amountMinor,
    })
    if (!authorization) throw new Error('Expected a refund for cancellation settlement')
    finalRefunds.push(authorization)
  }
  for (const authorization of finalRefunds) {
    expect(await recordRefundExecution(db, sessionId, authorization.id, execution, `refund-execution-evidence/${authorization.id}.pdf`))
      .toMatchObject({ status: 'executed' })
    expect(await decidePaymentRefund(db, sessionId, authorization.id, verifyRefund)).toMatchObject({ decision: 'verify' })
  }
  expect(await saleVerifiedPaymentTotals(db, finalDraft.id)).toMatchObject({ totalMinor: 0 })
  const statement = await readSalePaymentStatement(db, finalDraft.id)
  if (!statement) throw new Error('Expected a statement for the confirmed sale')
  expect(statement.totals.totalMinor).toBe(0)
  expect(statement.entries.map(entry => entry.paymentReference)).not.toContain(financePayment.reference)
  expect(statement.entries.map(entry => entry.paymentReference)).not.toContain(customerFinalPayment.reference)
  expect(statement.entries).toEqual(expect.arrayContaining([
    expect.objectContaining({ kind: 'description', amountMinor: 0 }),
    expect.objectContaining({ kind: 'reversal', amountMinor: -75 }),
    expect.objectContaining({ kind: 'refund', amountMinor: -500_000_000 }),
  ]))
  expect(new TextDecoder().decode((await renderPaymentStatement(statement)).subarray(0, 5))).toBe('%PDF-')
  expect(await readSaleCancellationSettlement(db, finalDraft.id)).toEqual({
    pendingPayments: true, unsettledPayments: false, unresolvedRefunds: false,
  })
  expect(await finalizeSaleCancellation(db, sessionId, finalDraft.id)).toBeNull()
  expect(await decideSalePayment(db, sessionId, finalDraft.id, financePayment.id, { decision: 'reject', reason: 'Synthetic payment not received' }))
    .toMatchObject({ status: 'rejected' })
  expect(await readSaleCancellationSettlement(db, finalDraft.id)).toEqual({
    pendingPayments: false, unsettledPayments: false, unresolvedRefunds: false,
  })
  const finalizations = await Promise.all([
    finalizeSaleCancellation(db, sessionId, finalDraft.id),
    finalizeSaleCancellation(db, sessionId, finalDraft.id),
  ])
  expect(finalizations.filter(Boolean)).toEqual([{ saleId: finalDraft.id, status: 'cancelled', vehicleReleased: true }])
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicle.id)).get()).toBeUndefined()
  expect(await findSaleInvoiceVersion(db, finalDraft.id, 1)).toMatchObject({ version: 1 })
}, 45_000)

it('transfers verified original import advances once and rejects mixed eligibility', async ({ onTestFinished }) => {
  const { userId } = await createFixture('valid')
  const now = Date.now()
  const importId = crypto.randomUUID()
  const saleId = crypto.randomUUID()
  const sessionId = crypto.randomUUID()
  const branchId = crypto.randomUUID()
  const approvedPriceId = crypto.randomUUID()
  onTestFinished(async () => {
    await db.update(users).set({ role: 'staff' }).where(eq(users.id, userId))
  })
  await db.update(users).set({ role: 'ceo', activatedAt: now, passwordHash: 'synthetic fixture' }).where(eq(users.id, userId))
  await db.insert(userSessions).values({
    id: sessionId, userId, tokenDigest: await digestOpaqueToken(generateOpaqueToken()),
    createdAt: now, expiresAt: now + sessionLifetimeMs, mfaVerifiedAt: now,
  })
  await db.insert(branches).values({ id: branchId, name: 'Synthetic transfer branch' })
  const vehicle = await registerVehicle(db, userId, { branchId, make: 'Synthetic', model: 'Transfer fixture' })
  const customer = await registerCustomer(db, userId, {
    name: 'Synthetic transfer customer', phone: '+94771234093',
    email: 'transfer-fixture@example.test', identityType: 'passport', identityNumber: 'TEST-TRANSFER',
  })
  await db.insert(vehicleImports).values({
    id: importId, reference: 'IMP-2025-999996', type: 'customer_specific', status: 'purchased',
    vehicleId: vehicle.id, purchasedAt: now, vehicleRequirements: 'Synthetic transfer vehicle', createdBy: userId, createdAt: now,
  })
  await db.insert(customerImportTerms).values({
    importId, customerId: customer.id, priceBasis: 'fixed', sellingPriceMinor: 100, advanceMinor: 30,
    downPaymentMinor: 30, downPaymentTiming: 'Before delivery', finalSettlementSource: 'customer',
  })
  await db.insert(customerImportFinalPrices).values({
    id: approvedPriceId, importId, amountMinor: 100, approvedBy: userId, approvedAt: now, reason: 'Synthetic final price',
  })
  await db.insert(sales).values({
    id: saleId, reference: 'SAL-2025-999996', importId, customerId: customer.id, vehicleId: vehicle.id,
    approvedImportPriceId: approvedPriceId, sellingPriceMinor: 100, advanceMinor: 30, downPaymentMinor: 30,
    finalSettlementSource: 'customer', createdBy: userId, createdByRole: 'ceo', createdAt: now,
  })
  await db.insert(vehicleAllocations).values({ vehicleId: vehicle.id, ownerType: 'sale', ownerId: saleId, acquiredAt: now })

  const verifiedId = crypto.randomUUID()
  const pendingId = crypto.randomUUID()
  const payment = { importId, stage: 'advance', payer: 'customer', method: 'cash', paidAt: now, recordedBy: userId, recordedAt: now } as const
  await db.insert(importPayments).values([
    { ...payment, id: verifiedId, reference: 'PAY-2025-999996', amountMinor: 20, status: 'verified' },
    { ...payment, id: pendingId, reference: 'PAY-2025-999997', amountMinor: 10, status: 'pending' },
  ])
  await db.insert(importPaymentDecisions).values({
    id: crypto.randomUUID(), paymentId: verifiedId, decision: 'verify', reason: 'Synthetic verification',
    receiptReference: 'REC-2025-999996', decidedBy: userId, decidedAt: now,
  })
  const transfer = { version: 1, reason: 'Synthetic transfer approval', paymentIds: [verifiedId] }
  expect(await approveImportPaymentTransfer(db, sessionId, saleId, { ...transfer, paymentIds: [verifiedId, pendingId] })).toBeNull()
  expect(await db.select().from(saleImportPaymentTransfers).where(eq(saleImportPaymentTransfers.saleId, saleId))).toHaveLength(0)
  const results = await Promise.all([
    approveImportPaymentTransfer(db, sessionId, saleId, transfer),
    approveImportPaymentTransfer(db, sessionId, saleId, transfer),
  ])
  expect(results.filter(Boolean)).toEqual([{ saleId, transferred: 1 }])
  expect(await db.select().from(saleImportPaymentTransfers).where(eq(saleImportPaymentTransfers.saleId, saleId)))
    .toMatchObject([{ paymentId: verifiedId }])
  expect(await db.select().from(importPayments).where(eq(importPayments.id, verifiedId)).get())
    .toMatchObject({ importId, reference: 'PAY-2025-999996', stage: 'advance', payer: 'customer', amountMinor: 20 })
  expect(await saleVerifiedPaymentTotals(db, saleId)).toEqual({
    advanceMinor: 20, downPaymentMinor: 0, finalBalanceMinor: 0, totalMinor: 20,
    grossMinor: '20', refundMinor: '0', correctionReductionMinor: '0',
  })
  const refund = await authorizePaymentRefund(db, sessionId, {
    submissionId: crypto.randomUUID(), paymentReference: 'PAY-2025-999996', amountMinor: 5, reason: 'Synthetic import refund',
  })
  if (!refund) throw new Error('Expected a refund for the original transferred import payment')
  expect(await recordRefundExecution(db, sessionId, refund.id, {
    method: 'cash', executionDate: formatColomboDateInput(Date.now()),
  }, 'refund-execution-evidence/synthetic-import.pdf')).toMatchObject({ status: 'executed' })
  expect(await decidePaymentRefund(db, sessionId, refund.id, { decision: 'verify', reason: 'Synthetic import refund verified' }))
    .toMatchObject({ decision: 'verify' })
  expect(await saleVerifiedPaymentTotals(db, saleId)).toMatchObject({ advanceMinor: 15, totalMinor: 15, refundMinor: '5' })
  expect(await cancelSaleDraft(db, sessionId, saleId, 'Transferred advance is unresolved')).toBeNull()
  await db.update(customers).set({ address: 'Synthetic linked sale address' }).where(eq(customers.id, customer.id))
  await db.insert(customerIdDocuments).values({
    id: crypto.randomUUID(), customerId: customer.id, version: 1, objectKey: 'synthetic-transfer-customer-id.pdf',
    sizeBytes: 100, submittedBy: userId, submittedAt: now,
  })
  await db.update(vehicles).set({ chassis: 'SYNTHETIC-TRANSFER-CHASSIS', branchArrivedAt: now, customsClearedAt: now })
    .where(eq(vehicles.id, vehicle.id))
  expect(await recordSaleAgreement(db, sessionId, {
    id: crypto.randomUUID(), saleId, saleVersion: 1, previousUploadVersion: 0,
    signedAt: now, finalBalanceDueDate: '2026-12-31', objectKey: 'sale-agreements/synthetic-linked.pdf', sizeBytes: 100,
  })).toMatchObject({ uploadVersion: 1 })
  const downPaymentId = crypto.randomUUID()
  await db.insert(importPayments).values({
    ...payment, id: downPaymentId, reference: 'PAY-2025-999995', stage: 'down_payment', amountMinor: 7, status: 'verified',
  })
  await db.insert(importPaymentDecisions).values({
    id: crypto.randomUUID(), paymentId: downPaymentId, decision: 'verify', reason: 'Synthetic down payment verification',
    receiptReference: 'REC-2025-999995', decidedBy: userId, decidedAt: now,
  })
  const installments = [
    { amountMinor: 10, paymentReference: 'PAY-2025-999998', receiptReference: 'REC-2025-999998', canConfirm: false },
    { amountMinor: 5, paymentReference: 'PAY-2025-999999', receiptReference: 'REC-2025-999999', canConfirm: true },
  ]
  for (const installment of installments) {
    const paymentId = crypto.randomUUID()
    await db.insert(importPayments).values({
      ...payment, id: paymentId, reference: installment.paymentReference, amountMinor: installment.amountMinor, status: 'verified',
    })
    await db.insert(importPaymentDecisions).values({
      id: crypto.randomUUID(), paymentId, decision: 'verify', reason: 'Synthetic verification',
      receiptReference: installment.receiptReference, decidedBy: userId, decidedAt: now,
    })
    const paymentIds = installment.canConfirm ? [paymentId] : [paymentId, downPaymentId]
    expect(await approveImportPaymentTransfer(db, sessionId, saleId, { ...transfer, paymentIds }))
      .toEqual({ saleId, transferred: paymentIds.length })
    expect(Boolean(await confirmSale(db, sessionId, saleId, 1))).toBe(installment.canConfirm)
  }
  expect(await saleVerifiedPaymentTotals(db, saleId)).toMatchObject({ advanceMinor: 30, downPaymentMinor: 7, grossMinor: '42', refundMinor: '5' })
  const confirmedInvoice = await findSaleInvoiceVersion(db, saleId)
  expect(confirmedInvoice).toMatchObject({ version: 1 })
  expect(await decideImportPayment(db, sessionId, importId, pendingId, {
    decision: 'reject', reason: 'Synthetic stale installment rejected',
  })).toMatchObject({ status: 'rejected' })
  const confirmedRefund = await authorizePaymentRefund(db, sessionId, {
    submissionId: crypto.randomUUID(), paymentReference: 'PAY-2025-999996', amountMinor: 2, reason: 'Synthetic post-confirmation refund',
  })
  if (!confirmedRefund) throw new Error('Expected refund on a confirmed linked sale')
  const paymentDate = formatColomboDateInput(Date.now())
  expect(await recordRefundExecution(db, sessionId, confirmedRefund.id, {
    method: 'cash', executionDate: paymentDate,
  }, 'refund-execution-evidence/synthetic-confirmed-import.pdf')).toMatchObject({ status: 'executed' })
  expect(await decidePaymentRefund(db, sessionId, confirmedRefund.id, { decision: 'verify', reason: 'Synthetic refund verified' }))
    .toMatchObject({ decision: 'verify' })
  expect(await saleVerifiedPaymentTotals(db, saleId)).toMatchObject({ advanceMinor: 28 })
  const replacement = await recordImportPayment(db, sessionId, importId, {
    submissionId: crypto.randomUUID(), stage: 'advance', payer: 'customer', method: 'cash', amountMinor: 2, paymentDate,
  })
  if (!replacement) throw new Error('Expected replacement advance on a confirmed linked sale')
  expect(await decideImportPayment(db, sessionId, importId, replacement.id, { decision: 'verify', reason: 'Synthetic replacement verified' }))
    .toMatchObject({ status: 'verified' })
  expect(await saleVerifiedPaymentTotals(db, saleId)).toMatchObject({ advanceMinor: 28 })
  expect(await approveImportPaymentTransfer(db, sessionId, saleId, { ...transfer, paymentIds: [replacement.id] }))
    .toEqual({ saleId, transferred: 1 })
  expect(await saleVerifiedPaymentTotals(db, saleId)).toMatchObject({ advanceMinor: 30, downPaymentMinor: 7, grossMinor: '44', refundMinor: '7' })
  expect(await readImportPaymentStatement(db, importId)).toEqual({ linkedSaleId: saleId })
  const statement = await readSalePaymentStatement(db, saleId)
  expect(statement?.entries.filter(entry => entry.kind === 'payment' && entry.paymentReference === 'PAY-2025-999996')).toEqual([
    expect.objectContaining({ reference: 'REC-2025-999996', stage: 'advance', amountMinor: 20 }),
  ])
  expect(await findSaleInvoiceVersion(db, saleId)).toEqual(confirmedInvoice)
  const revision = await requestSalePriceRevision(db, sessionId, saleId, {
    invoiceVersion: 1, sellingPriceMinor: 110, downPaymentMinor: 40,
    finalSettlementSource: 'finance_company', reason: 'Synthetic revised agreement',
  })
  if (!revision) throw new Error('Expected a price revision request')
  expect(await approveSalePriceRevision(db, sessionId, saleId, revision.id, 'Synthetic approval')).toBeNull()
  expect(await recordPriceRevisionEvidence(db, sessionId, {
    id: crypto.randomUUID(), requestId: revision.id, saleId, objectKey: 'synthetic-approval-evidence.pdf', sizeBytes: 100,
  })).toMatchObject({ requestId: revision.id })
  const incompatible = await recordSalePayment(db, sessionId, saleId, {
    submissionId: crypto.randomUUID(), stage: 'final_balance', payer: 'customer', method: 'cash', amountMinor: 1, paymentDate,
  })
  if (!incompatible) throw new Error('Expected a pending payment under the original plan')
  expect(await approveSalePriceRevision(db, sessionId, saleId, revision.id, 'Synthetic approval')).toBeNull()
  await decideSalePayment(db, sessionId, saleId, incompatible.id, { decision: 'reject', reason: 'Synthetic payment not received' })
  const approvals = await Promise.all([
    approveSalePriceRevision(db, sessionId, saleId, revision.id, 'Synthetic approval'),
    approveSalePriceRevision(db, sessionId, saleId, revision.id, 'Competing approval'),
  ])
  expect(approvals.filter(Boolean)).toEqual([{ requestId: revision.id, decision: 'approve' }])
  expect(await findSaleInvoiceVersion(db, saleId, 1)).toEqual(confirmedInvoice)
  expect(await findSaleInvoiceVersion(db, saleId)).toMatchObject({
    reference: confirmedInvoice?.reference, version: 2, sellingPriceMinor: 110, previousSellingPriceMinor: 100,
  })
  expect(await db.select().from(sales).where(eq(sales.id, saleId)).get())
    .toMatchObject({ version: 2, sellingPriceMinor: 110, downPaymentMinor: 40, finalSettlementSource: 'finance_company' })
  expect(await db.select().from(customerImportFinalPrices).where(eq(customerImportFinalPrices.id, approvedPriceId)).get())
    .toMatchObject({ amountMinor: 100 })
  const getFinancialStatus = () => db.select({ status: vehicleSaleFinancialStatus(sql`${vehicles.id}`) })
    .from(vehicles).where(eq(vehicles.id, vehicle.id)).get()
  expect(await getFinancialStatus()).toEqual({ status: 'sale_in_progress' })
  const installmentsToSettle = [
    { stage: 'down_payment', payer: 'customer', amountMinor: 33 },
    { stage: 'final_balance', payer: 'finance_company', payerName: 'Synthetic Finance', amountMinor: 40 },
  ] as const
  for (const installment of installmentsToSettle) {
    const recorded = await recordSalePayment(db, sessionId, saleId, {
      ...installment, submissionId: crypto.randomUUID(), method: 'cash', paymentDate,
    })
    if (!recorded) throw new Error('Expected a settlement installment')
    expect(await getFinancialStatus()).toEqual({ status: 'sale_in_progress' })
    expect(await decideSalePayment(db, sessionId, saleId, recorded.id, { decision: 'verify', reason: 'Synthetic settlement' }))
      .toMatchObject({ status: 'verified' })
  }
  expect(await getFinancialStatus()).toEqual({ status: 'sold' })
  const reopeningRefund = await authorizePaymentRefund(db, sessionId, {
    submissionId: crypto.randomUUID(), paymentReference: replacement.reference, amountMinor: 1, reason: 'Synthetic reopened settlement',
  })
  if (!reopeningRefund) throw new Error('Expected a refund against the transferred advance')
  expect(await recordRefundExecution(db, sessionId, reopeningRefund.id, { method: 'cash', executionDate: paymentDate },
    'refund-execution-evidence/synthetic-reopened-settlement.pdf')).toMatchObject({ status: 'executed' })
  expect(await getFinancialStatus()).toEqual({ status: 'sold' })
  expect(await decidePaymentRefund(db, sessionId, reopeningRefund.id, { decision: 'verify', reason: 'Synthetic verified refund' }))
    .toMatchObject({ decision: 'verify' })
  expect(await getFinancialStatus()).toEqual({ status: 'sale_in_progress' })
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicle.id)).get())
    .toMatchObject({ ownerType: 'sale', ownerId: saleId })
}, 15_000)

it('saves local and import quotations and guards revision creation and decisions', async () => {
  const { userId } = await createFixture('valid')
  const now = Date.now()
  const sessionId = crypto.randomUUID()
  const branchId = crypto.randomUUID()
  await db.update(users).set({ activatedAt: now, passwordHash: 'synthetic fixture' }).where(eq(users.id, userId))
  await db.insert(userSessions).values({
    id: sessionId, userId, tokenDigest: await digestOpaqueToken(generateOpaqueToken()),
    createdAt: now, expiresAt: now + sessionLifetimeMs,
  })
  await db.insert(branches).values({ id: branchId, name: 'Synthetic quotation branch' })
  const vehicle = await registerVehicle(db, userId, { branchId, make: 'Synthetic', model: 'Quotation fixture' })
  const customer = await registerCustomer(db, userId, {
    name: 'Synthetic quotation customer', phone: '+94771234075',
    email: 'quotation-fixture@example.test', identityType: 'passport', identityNumber: 'TEST-QUOTATION',
  })
  const schema = createQuotationDraftSchema(now)
  const common = {
    customerId: customer.id, quotedPrice: '50000000', validThrough: formatColomboDateInput(now),
    downPaymentTiming: 'Before delivery', finalSettlementSource: 'both',
  }
  const local = schema.parse({ ...common, type: 'local', vehicleId: vehicle.id, priceBasis: 'fixed' })
  const imported = schema.parse({ ...common, type: 'import', vehicleRequirements: 'Hybrid SUV', priceBasis: 'estimated', advance: '5000000' })
  const quotes = await Promise.all([
    createQuotationDraft(db, sessionId, { ...local, customerId: crypto.randomUUID() }),
    createQuotationDraft(db, sessionId, local),
    createQuotationDraft(db, sessionId, imported),
  ])
  const [missing, localQuote, importQuote] = quotes
  expect(missing).toBeNull()
  if (!localQuote || !importQuote) throw new Error('Expected both drafts')
  expect(localQuote.reference).toMatch(/^QUO-\d{4}-\d{6}$/)
  expect(importQuote.reference).toMatch(/^QUO-\d{4}-\d{6}$/)
  expect(localQuote.reference).not.toBe(importQuote.reference)
  expect(await db.select().from(quotations).where(eq(quotations.customerId, customer.id))).toHaveLength(2)
  expect(await db.select().from(quotationRevisions).where(eq(quotationRevisions.quotationId, localQuote.id)).get())
    .toMatchObject({ revision: 1, vehicleId: vehicle.id, advanceMinor: 0 })
  expect(await db.select().from(quotationRevisions).where(eq(quotationRevisions.quotationId, importQuote.id)).get())
    .toMatchObject({ revision: 1, vehicleId: null, vehicleRequirements: 'Hybrid SUV', advanceMinor: 500_000_000 })
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicle.id))).toHaveLength(0)
  expect(await db.select().from(businessAuditEvents).where(eq(businessAuditEvents.entityId, localQuote.id)))
    .toMatchObject([{ entityType: 'quotation', action: 'create', resultingVersion: 1 }])
  const approval = { revision: 1, decision: 'approve', reason: 'Synthetic approval' } as const
  expect(await decideQuotation(db, sessionId, localQuote.id, approval)).toBeNull()
  await db.update(users).set({ role: 'manager' }).where(eq(users.id, userId))
  expect(await decideQuotation(db, sessionId, localQuote.id, approval)).toBeNull()
  await db.insert(vehicleApprovedPrices).values({
    id: crypto.randomUUID(), vehicleId: vehicle.id, vehicleVersion: 1,
    amountMinor: local.quotedPriceMinor, approvedBy: userId, approvedAt: now, reason: 'Synthetic stock price fixture',
  })
  const decisions = await Promise.all([
    decideQuotation(db, sessionId, localQuote.id, approval),
    decideQuotation(db, sessionId, localQuote.id, approval),
  ])
  expect(decisions.filter(Boolean)).toMatchObject([{ id: localQuote.id, decision: 'approve', revision: 1 }])
  expect(await db.select({
    beforeExpiry: quotationStatusAt(local.expiresAt - 1),
    atExpiry: quotationStatusAt(local.expiresAt),
    decision: quotationDecisions.decision,
  }).from(quotationRevisions)
    .leftJoin(quotationDecisions, eq(quotationDecisions.revisionId, quotationRevisions.id))
    .where(eq(quotationRevisions.quotationId, localQuote.id)).get())
    .toEqual({ beforeExpiry: 'approved', atExpiry: 'expired', decision: 'approve' })
  expect(await captureQuotationDocument(db, sessionId, importQuote.id, 1)).toBeNull()
  const snapshots = await Promise.all([
    captureQuotationDocument(db, sessionId, localQuote.id, 1),
    captureQuotationDocument(db, sessionId, localQuote.id, 1),
  ])
  const snapshot = snapshots.find(result => result !== null)
  if (!snapshot) throw new Error('Expected an approved quotation snapshot')
  expect(snapshots.filter(Boolean)).toHaveLength(1)
  await db.update(customers).set({ name: 'Updated synthetic name' }).where(eq(customers.id, customer.id))
  const storedSnapshot = await db.select().from(quotationDocumentSnapshots)
    .where(eq(quotationDocumentSnapshots.id, snapshot.id)).get()
  if (!storedSnapshot) throw new Error('Expected a preserved snapshot')
  expect(JSON.parse(storedSnapshot.payload)).toMatchObject({
    reference: localQuote.reference, revision: 1, customerName: 'Synthetic quotation customer',
    vehicleReference: vehicle.reference, quotedPriceMinor: local.quotedPriceMinor,
  })
  expect(JSON.parse(storedSnapshot.payload)).not.toHaveProperty('identityNumber')
  const cancellation = { revision: 1, reason: 'Synthetic cancellation' }
  const cancellations = await Promise.all([
    cancelQuotation(db, sessionId, localQuote.id, cancellation),
    cancelQuotation(db, sessionId, localQuote.id, cancellation),
  ])
  expect(cancellations.filter(Boolean)).toHaveLength(1)
  expect(await db.select({ status: quotationStatusAt(now), decision: quotationDecisions.decision })
    .from(quotationRevisions)
    .leftJoin(quotationDecisions, eq(quotationDecisions.revisionId, quotationRevisions.id))
    .where(eq(quotationRevisions.quotationId, localQuote.id)).get())
    .toEqual({ status: 'cancelled', decision: 'approve' })
  expect(await decideQuotation(db, sessionId, importQuote.id, {
    revision: 1, decision: 'reject', reason: 'Review the import terms',
  })).toMatchObject({ decision: 'reject' })
  const revised = schema.parse({
    ...common, type: 'import', vehicleRequirements: 'Revised Hybrid SUV specifications',
    priceBasis: 'estimated', advance: '5000000', quotedPrice: '52000000',
  })
  expect(await createQuotationRevision(db, sessionId, importQuote.id, 1, { ...revised, customerId: crypto.randomUUID() })).toBeNull()
  const revisions = await Promise.all([
    createQuotationRevision(db, sessionId, importQuote.id, 1, revised),
    createQuotationRevision(db, sessionId, importQuote.id, 1, revised),
  ])
  expect(revisions.filter(Boolean)).toEqual([{ id: importQuote.id, revision: 2 }])
  expect(await db.select().from(quotationRevisions)
    .where(eq(quotationRevisions.quotationId, importQuote.id))
    .orderBy(quotationRevisions.revision)).toMatchObject([
    { revision: 1, quotedPriceMinor: imported.quotedPriceMinor, vehicleRequirements: 'Hybrid SUV' },
    { revision: 2, quotedPriceMinor: revised.quotedPriceMinor, vehicleRequirements: 'Revised Hybrid SUV specifications' },
  ])
  expect(await db.select({ decision: quotationDecisions.decision }).from(quotationRevisions)
    .leftJoin(quotationDecisions, eq(quotationDecisions.revisionId, quotationRevisions.id))
    .where(eq(quotationRevisions.quotationId, importQuote.id))
    .orderBy(quotationRevisions.revision)).toEqual([{ decision: 'reject' }, { decision: null }])
  expect(await decideQuotation(db, sessionId, importQuote.id, approval)).toBeNull()
  expect(await cancelQuotation(db, sessionId, importQuote.id, { ...cancellation, revision: 2 }))
    .toMatchObject({ revision: 2 })
  expect(await decideQuotation(db, sessionId, importQuote.id, { ...approval, revision: 2 })).toBeNull()
  expect(await createQuotationRevision(db, sessionId, importQuote.id, 2, revised))
    .toEqual({ id: importQuote.id, revision: 3 })
  expect(await db.select().from(quotationDecisions)
    .innerJoin(quotationRevisions, eq(quotationRevisions.id, quotationDecisions.revisionId))
    .where(eq(quotationRevisions.quotationId, localQuote.id))).toHaveLength(1)
  expect(await db.select().from(vehicleApprovedPrices).where(eq(vehicleApprovedPrices.vehicleId, vehicle.id)))
    .toMatchObject([{ amountMinor: local.quotedPriceMinor }])
}, 15_000)

it('confirms eligible customer-specific imports and guards cash advance recording and verification', async ({ onTestFinished }) => {
  const { userId } = await createFixture('valid')
  const now = Date.now()
  const sessionId = crypto.randomUUID()
  await db.update(users).set({ activatedAt: now, passwordHash: 'synthetic fixture' }).where(eq(users.id, userId))
  await db.insert(userSessions).values({
    id: sessionId, userId, tokenDigest: await digestOpaqueToken(generateOpaqueToken()),
    createdAt: now, expiresAt: now + sessionLifetimeMs,
  })
  const customer = await registerCustomer(db, userId, {
    name: 'Synthetic import customer', phone: '+94771234059',
    email: 'draft-import@example.test', identityType: 'passport', identityNumber: 'TEST-DRAFT-IMPORT',
  })
  const input = {
    customerId: customer.id, type: 'customer_specific', vehicleRequirements: 'Synthetic SUV',
    priceBasis: 'estimated', sellingPriceMinor: 4_500_000_000, advanceMinor: 500_000_000,
    downPaymentMinor: 3_500_000_000, finalBalanceMinor: 500_000_000,
    finalSettlementSource: 'both', downPaymentTiming: 'At branch arrival',
  } as const

  expect(await createCustomerImport(db, sessionId, { ...input, customerId: crypto.randomUUID() })).toBeNull()
  await expect(createCustomerImport(db, sessionId, { ...input, advanceMinor: input.sellingPriceMinor })).rejects.toThrow()
  expect(await db.select().from(vehicleImports).where(eq(vehicleImports.createdBy, userId))).toHaveLength(0)
  const draft = await createCustomerImport(db, sessionId, input)
  if (!draft) throw new Error('Expected a customer-specific import draft')
  expect(draft.reference).toMatch(/^IMP-\d{4}-\d{6}$/)
  expect(await db.select().from(customerImportTerms).where(eq(customerImportTerms.importId, draft.id)).get())
    .toMatchObject({ customerId: customer.id, advanceMinor: input.advanceMinor, downPaymentMinor: input.downPaymentMinor })
  expect(await db.select().from(businessAuditEvents).where(eq(businessAuditEvents.entityId, draft.id)))
    .toMatchObject([{ entityType: 'import', action: 'create', actorId: userId }])
  await db.update(customers).set({ archivedAt: now }).where(eq(customers.id, customer.id))
  expect(await createCustomerImport(db, sessionId, input)).toBeNull()
  expect(await db.select().from(vehicleImports).where(eq(vehicleImports.createdBy, userId)))
    .toMatchObject([{ id: draft.id, status: 'draft', type: 'customer_specific' }])

  const agreement = {
    id: crypto.randomUUID(), importId: draft.id, version: 1,
    objectKey: `customer-import-agreements/${crypto.randomUUID()}.pdf`, sizeBytes: 100,
  }
  await db.update(customers).set({ archivedAt: null }).where(eq(customers.id, customer.id))
  expect(await recordCustomerImportAgreement(db, sessionId, agreement)).toBeNull()
  onTestFinished(async () => {
    await db.update(users).set({ role: 'staff' }).where(eq(users.id, userId))
  })
  await db.update(users).set({ role: 'ceo' }).where(eq(users.id, userId))
  await db.update(userSessions).set({ mfaVerifiedAt: now }).where(eq(userSessions.id, sessionId))
  const approve = { version: 1, decision: 'approve', reason: 'Synthetic order review' } as const
  const idDocument = {
    id: crypto.randomUUID(), customerId: customer.id, version: 1,
    objectKey: `customer-id-documents/${crypto.randomUUID()}.pdf`, sizeBytes: 100, submittedBy: userId, submittedAt: now,
  }
  await db.update(customers).set({ address: 'Synthetic address' }).where(eq(customers.id, customer.id))
  await db.insert(customerIdDocuments).values(idDocument)
  expect(await decideImportOrder(db, sessionId, draft.id, approve)).toBeNull()
  expect(await recordCustomerImportAgreement(db, sessionId, agreement)).toEqual({ submitted: true, version: 2 })
  expect(await recordCustomerImportAgreement(db, sessionId, agreement)).toBeNull()
  expect(await db.select().from(vehicleImports).where(eq(vehicleImports.id, draft.id)).get())
    .toMatchObject({ version: 2, status: 'draft' })
  expect(await db.select().from(customerImportAgreements).where(eq(customerImportAgreements.importId, draft.id)))
    .toMatchObject([{ id: agreement.id, importVersion: 2, submittedBy: userId }])
  expect(await db.select().from(businessAuditEvents).where(eq(businessAuditEvents.id, agreement.id)))
    .toMatchObject([{ action: 'submit_signed_import_agreement', previousVersion: 1, resultingVersion: 2 }])

  const currentApproval = { ...approve, version: 2 }
  await db.update(customers).set({ address: ' ' }).where(eq(customers.id, customer.id))
  expect(await decideImportOrder(db, sessionId, draft.id, currentApproval)).toBeNull()
  await db.update(customers).set({ address: 'Synthetic address' }).where(eq(customers.id, customer.id))
  await db.delete(customerIdDocuments).where(eq(customerIdDocuments.id, idDocument.id))
  expect(await decideImportOrder(db, sessionId, draft.id, currentApproval)).toBeNull()
  await db.insert(customerIdDocuments).values(idDocument)
  expect(await decideImportOrder(db, sessionId, draft.id, approve)).toBeNull()
  const decisions = await Promise.all([
    decideImportOrder(db, sessionId, draft.id, currentApproval),
    decideImportOrder(db, sessionId, draft.id, currentApproval),
  ])
  expect(decisions.filter(Boolean)).toEqual([{ id: draft.id, status: 'confirmed', version: 3 }])
  expect(await db.select().from(vehicleImports).where(eq(vehicleImports.id, draft.id)).get())
    .toMatchObject({ status: 'confirmed', version: 3 })

  const payment = {
    stage: 'advance', payer: 'customer', method: 'cash', amountMinor: 300_000_000,
    paymentDate: '2025-01-06', backdateReason: 'Synthetic payment entered later',
  } as const
  const first = { ...payment, submissionId: crypto.randomUUID() }
  const second = { ...payment, submissionId: crypto.randomUUID() }
  const payments = await Promise.all([
    recordImportPayment(db, sessionId, draft.id, first),
    recordImportPayment(db, sessionId, draft.id, second),
  ])
  const winner = payments.find(result => result !== null)
  expect(payments.filter(Boolean)).toHaveLength(1)
  if (!winner) throw new Error('Expected one pending advance')
  expect(winner.reference).toMatch(/^PAY-\d{4}-\d{6}$/)
  expect(await recordImportPayment(db, sessionId, draft.id, {
    ...payment, amountMinor: 200_000_000, submissionId: winner.id,
  })).toBeNull()
  expect(await recordImportPayment(db, sessionId, draft.id, {
    ...payment, amountMinor: 200_000_000, submissionId: crypto.randomUUID(),
  })).toMatchObject({ status: 'pending' })
  const savedPayments = await db.select().from(importPayments).where(eq(importPayments.importId, draft.id))
  expect(savedPayments).toHaveLength(2)
  expect(savedPayments.every(row => row.status === 'pending')).toBe(true)
  expect(savedPayments.reduce((total, row) => total + row.amountMinor, 0)).toBe(input.advanceMinor)
  expect(await db.select().from(businessAuditEvents).where(eq(businessAuditEvents.entityId, winner.id)))
    .toMatchObject([{ action: 'record_import_advance', actorId: userId }])

  const verify = { decision: 'verify', reason: 'Cash confirmed' } as const
  await db.update(users).set({ role: 'manager' }).where(eq(users.id, userId))
  expect(await decideImportPayment(db, sessionId, draft.id, winner.id, verify)).toBeNull()
  await db.update(users).set({ role: 'ceo' }).where(eq(users.id, userId))
  const verifications = await Promise.all([
    decideImportPayment(db, sessionId, draft.id, winner.id, verify),
    decideImportPayment(db, sessionId, draft.id, winner.id, verify),
  ])
  const receiptReference = winner.reference.replace(/^PAY-/, 'REC-')
  expect(verifications.filter(Boolean)).toEqual([{ id: winner.id, status: 'verified', receiptReference }])
  expect(await db.select().from(importPaymentDecisions).where(eq(importPaymentDecisions.paymentId, winner.id)))
    .toMatchObject([{ decision: 'verify', receiptReference, decidedBy: userId }])

  const remainingPayment = savedPayments.find(row => row.id !== winner.id)
  if (!remainingPayment) throw new Error('Expected a second payment')
  expect(await decideImportPayment(db, sessionId, draft.id, remainingPayment.id, {
    decision: 'reject', reason: 'Cash could not be confirmed',
  })).toEqual({ id: remainingPayment.id, status: 'rejected', receiptReference: null })
  expect(await db.select().from(importPayments).where(eq(importPayments.id, winner.id)).get())
    .toMatchObject({ amountMinor: payment.amountMinor, status: 'verified', reference: winner.reference })
  expect(await db.select().from(importPayments).where(eq(importPayments.id, remainingPayment.id)).get())
    .toMatchObject({ status: 'rejected' })

  const branchId = crypto.randomUUID()
  await db.insert(branches).values({ id: branchId, name: 'Synthetic customer import branch' })
  const purchase = {
    version: 3,
    purchaseDate: formatColomboDateInput(Date.now()),
    vehicle: { branchId, make: 'Synthetic Import', model: draft.id },
  }
  const importDownPayment = {
    ...payment, stage: 'down_payment', method: 'cheque', submissionId: crypto.randomUUID(), amountMinor: 100,
  } as const
  expect(await recordImportPayment(db, sessionId, draft.id, importDownPayment)).toBeNull()
  const recordedDownPayment = await recordImportPayment(db, sessionId, draft.id, importDownPayment, 'import-payment-evidence/synthetic-cheque.pdf')
  if (!recordedDownPayment) throw new Error('Expected a separate down payment installment')
  expect(await decideImportPayment(db, sessionId, draft.id, recordedDownPayment.id, verify)).toBeNull()
  expect(await decideImportPayment(db, sessionId, draft.id, recordedDownPayment.id, { ...verify, chequeClearedDate: '2099-01-01' })).toBeNull()
  expect(await decideImportPayment(db, sessionId, draft.id, recordedDownPayment.id, { ...verify, chequeClearedDate: purchase.purchaseDate }))
    .toMatchObject({ status: 'verified', receiptReference: recordedDownPayment.reference.replace(/^PAY-/, 'REC-') })
  expect(await db.select().from(importPaymentDecisions).where(eq(importPaymentDecisions.paymentId, recordedDownPayment.id)).get())
    .toMatchObject({ chequeClearedAt: Date.parse(`${purchase.purchaseDate}T00:00:00+05:30`) })
  expect(await db.select().from(importPayments).where(eq(importPayments.id, recordedDownPayment.id)).get())
    .toMatchObject({ stage: 'down_payment', amountMinor: 100, status: 'verified' })
  expect(await recordPaymentCorrection(db, sessionId, {
    submissionId: crypto.randomUUID(), paymentReference: recordedDownPayment.reference,
    kind: 'amount', amountDeltaMinor: -25, reason: 'Synthetic import down payment correction',
  }, 'payment-correction-evidence/synthetic-import-down.pdf')).toMatchObject({ kind: 'amount' })
  expect(await readImportPaymentStatement(db, draft.id)).toMatchObject({ statement: { totals: { downPaymentMinor: 75 } } })
  expect(await recordImportPayment(db, sessionId, draft.id, {
    ...importDownPayment, method: 'cash', submissionId: crypto.randomUUID(), amountMinor: input.downPaymentMinor,
  })).toBeNull()
  expect(await recordImportPurchase(db, sessionId, draft.id, purchase)).toBeNull()
  const replacement = await recordImportPayment(db, sessionId, draft.id, {
    ...payment, amountMinor: 200_000_000, submissionId: crypto.randomUUID(),
  })
  if (!replacement) throw new Error('Expected a replacement advance')
  expect(await recordImportPurchase(db, sessionId, draft.id, purchase)).toBeNull()
  expect(await decideImportPayment(db, sessionId, draft.id, replacement.id, verify))
    .toMatchObject({ status: 'verified' })
  expect(await recordImportPurchase(db, sessionId, draft.id, { ...purchase, purchaseDate: '2025-01-07' }))
    .toBeNull()
  const advanceRefund = await authorizePaymentRefund(db, sessionId, {
    submissionId: crypto.randomUUID(), paymentReference: replacement.reference,
    amountMinor: 100, reason: 'Synthetic refund before import purchase',
  })
  if (!advanceRefund) throw new Error('Expected a refund on the verified advance')
  expect(await recordRefundExecution(db, sessionId, advanceRefund.id, {
    method: 'cash', executionDate: purchase.purchaseDate,
  }, 'refund-execution-evidence/synthetic-prepurchase.pdf')).toMatchObject({ status: 'executed' })
  expect(await decidePaymentRefund(db, sessionId, advanceRefund.id, { decision: 'verify', reason: 'Synthetic refund verified' }))
    .toMatchObject({ decision: 'verify' })
  expect(await recordImportPurchase(db, sessionId, draft.id, purchase)).toBeNull()
  const restoredAdvance = await recordImportPayment(db, sessionId, draft.id, {
    ...payment, amountMinor: 100, submissionId: crypto.randomUUID(), paymentDate: purchase.purchaseDate,
  })
  if (!restoredAdvance) throw new Error('Expected verified refund to reopen the advance stage')
  expect(await decideImportPayment(db, sessionId, draft.id, restoredAdvance.id, verify)).toMatchObject({ status: 'verified' })
  const purchased = await recordImportPurchase(db, sessionId, draft.id, purchase)
  if (!purchased) throw new Error('Expected a customer-specific purchase')
  const postPurchaseAdvance = { ...payment, submissionId: crypto.randomUUID(), amountMinor: 50, paymentDate: purchase.purchaseDate }
  expect(await recordImportPayment(db, sessionId, draft.id, postPurchaseAdvance)).toBeNull()
  const postPurchaseRefund = await authorizePaymentRefund(db, sessionId, {
    submissionId: crypto.randomUUID(), paymentReference: restoredAdvance.reference,
    amountMinor: 50, reason: 'Synthetic advance refund after purchase',
  })
  if (!postPurchaseRefund) throw new Error('Expected an advance refund after purchase')
  expect(await recordRefundExecution(db, sessionId, postPurchaseRefund.id, {
    method: 'cash', executionDate: purchase.purchaseDate,
  }, 'refund-execution-evidence/synthetic-postpurchase.pdf')).toMatchObject({ status: 'executed' })
  expect(await decidePaymentRefund(db, sessionId, postPurchaseRefund.id, { decision: 'verify', reason: 'Synthetic refund verified' }))
    .toMatchObject({ decision: 'verify' })
  const postPurchaseReplacement = await recordImportPayment(db, sessionId, draft.id, postPurchaseAdvance)
  if (!postPurchaseReplacement) throw new Error('Expected post-purchase replacement advance')
  expect(await decideImportPayment(db, sessionId, draft.id, postPurchaseReplacement.id, verify))
    .toMatchObject({ status: 'verified' })
  expect(await db.select().from(vehicles).where(eq(vehicles.model, draft.id)))
    .toMatchObject([{ id: purchased.vehicleId, availabilityRestriction: 'unavailable', publishedAt: null }])
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, purchased.vehicleId)).get())
    .toMatchObject({ ownerType: 'customer-import', ownerId: draft.id })
  expect(await recordImportPurchase(db, sessionId, draft.id, purchase)).toBeNull()

  const milestoneDate = purchase.purchaseDate
  const hold = { version: purchased.version, action: 'hold', reason: 'Synthetic hold' } as const
  const held = await changeImportHold(db, sessionId, draft.id, hold)
  if (!held) throw new Error('Expected customer import hold')
  expect(held.heldAt).toBeTypeOf('number')
  expect(await changeImportHold(db, sessionId, draft.id, hold)).toBeNull()
  expect(await decideImportBillOfLading(db, sessionId, draft.id, {
    version: held.version, decision: 'approve', decisionDate: milestoneDate,
  })).toBeNull()
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, purchased.vehicleId)).get())
    .toMatchObject({ ownerType: 'customer-import', ownerId: draft.id })
  const resumed = await changeImportHold(db, sessionId, draft.id, {
    version: held.version, action: 'resume', reason: 'Synthetic resume',
  })
  if (!resumed) throw new Error('Expected customer import resume')
  expect(resumed.heldAt).toBeNull()
  const approval = await decideImportBillOfLading(db, sessionId, draft.id, {
    version: resumed.version, decision: 'approve', decisionDate: milestoneDate,
  })
  if (!approval) throw new Error('Expected customer import Bill of Lading approval')
  const shipment = await recordImportShipment(db, sessionId, draft.id, {
    version: approval.version, method: 'container', shipmentDate: milestoneDate,
  })
  if (!shipment) throw new Error('Expected customer import shipment')
  const arrival = await recordSriLankaArrival(db, sessionId, draft.id, {
    version: shipment.version, arrivalDate: milestoneDate,
  })
  if (!arrival) throw new Error('Expected customer import Sri Lanka arrival')
  const clearance = await recordCustomsClearance(db, sessionId, draft.id, {
    version: arrival.version, clearanceDate: milestoneDate,
  })
  if (!clearance) throw new Error('Expected customer import customs clearance')
  const finalPrice = { version: clearance.version, amount: 4_600_000_000, reason: 'Final agreed selling price' }
  expect(await approveCustomerImportFinalPrice(db, sessionId, draft.id, finalPrice)).toBeNull()
  expect(await recordBranchArrival(db, userId, purchased.vehicleId, 2, clearance.customsClearedAt)).toBe(true)
  expect(await releaseCompanyStockImport(db, sessionId, draft.id, {
    version: clearance.version, reason: 'Stock release must not apply to customer imports',
  })).toBeNull()
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, purchased.vehicleId)).get())
    .toMatchObject({ ownerType: 'customer-import', ownerId: draft.id })
  expect(await db.select().from(vehicles).where(eq(vehicles.id, purchased.vehicleId)).get())
    .toMatchObject({
      availabilityRestriction: 'unavailable',
      publishedAt: null,
      customsClearedAt: clearance.customsClearedAt,
      branchArrivedAt: clearance.customsClearedAt,
    })
  expect(await approveCustomerImportFinalPrice(db, sessionId, draft.id, {
    ...finalPrice, amount: input.advanceMinor + input.downPaymentMinor - 1,
  })).toBeNull()
  await db.update(customerImportTerms).set({ priceBasis: 'fixed' }).where(eq(customerImportTerms.importId, draft.id))
  expect(await approveCustomerImportFinalPrice(db, sessionId, draft.id, finalPrice)).toBeNull()
  await db.update(customerImportTerms).set({ priceBasis: 'estimated' }).where(eq(customerImportTerms.importId, draft.id))
  const approvals = await Promise.all([
    approveCustomerImportFinalPrice(db, sessionId, draft.id, finalPrice),
    approveCustomerImportFinalPrice(db, sessionId, draft.id, finalPrice),
  ])
  expect(approvals.filter(Boolean)).toEqual([{
    id: draft.id, amountMinor: finalPrice.amount, version: clearance.version + 1,
  }])
  expect(await db.select().from(customerImportFinalPrices).where(eq(customerImportFinalPrices.importId, draft.id)))
    .toMatchObject([{ amountMinor: finalPrice.amount, approvedBy: userId, reason: finalPrice.reason }])
  expect(await db.select().from(customerImportTerms).where(eq(customerImportTerms.importId, draft.id)).get())
    .toMatchObject({ sellingPriceMinor: input.sellingPriceMinor })
  expect(await db.select().from(vehicleApprovedPrices).where(eq(vehicleApprovedPrices.vehicleId, purchased.vehicleId)))
    .toHaveLength(0)
  const finalPriceVersion = clearance.version + 1
  const linkedDrafts = await Promise.all([
    createLinkedImportSaleDraft(db, sessionId, draft.id, finalPriceVersion),
    createLinkedImportSaleDraft(db, sessionId, draft.id, finalPriceVersion),
  ])
  const linked = linkedDrafts.find(result => result !== null)
  if (!linked) throw new Error('Expected a linked import sale')
  expect(linkedDrafts.filter(Boolean)).toHaveLength(1)
  expect(await db.select().from(sales).where(eq(sales.id, linked.id)).get())
    .toMatchObject({ importId: draft.id, sellingPriceMinor: finalPrice.amount, advanceMinor: input.advanceMinor,
      downPaymentMinor: input.downPaymentMinor, expiresAt: null })
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, purchased.vehicleId)).get())
    .toMatchObject({ ownerType: 'sale', ownerId: linked.id })
  expect(await cancelImport(db, sessionId, draft.id, {
    version: finalPriceVersion + 1, reason: 'Import still has a linked draft',
  })).toBeNull()
  expect(await cancelSaleDraft(db, sessionId, linked.id, 'Synthetic linked draft cancellation'))
    .toMatchObject({ status: 'cancelled' })
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, purchased.vehicleId)).get())
    .toMatchObject({ ownerType: 'customer-import', ownerId: draft.id })
  const revocation = { version: finalPriceVersion + 2, reason: 'Synthetic tracking revocation' }
  const revocations = await Promise.all([
    revokeImportTracking(db, sessionId, draft.id, revocation),
    revokeImportTracking(db, sessionId, draft.id, revocation),
  ])
  const revoked = revocations.find(result => result !== null)
  if (!revoked) throw new Error('Expected customer import tracking revocation')
  expect(revocations.filter(Boolean)).toHaveLength(1)
  expect(await revokeImportTracking(db, sessionId, draft.id, { ...revocation, version: revoked.version })).toBeNull()
  expect(await db.select().from(vehicleImports).where(eq(vehicleImports.id, draft.id)).get())
    .toMatchObject({ trackingRevokedAt: revoked.trackingRevokedAt, status: 'purchased', cancelledAt: null })
  expect(await db.select().from(businessAuditEvents).where(and(
    eq(businessAuditEvents.entityId, draft.id),
    eq(businessAuditEvents.action, 'revoke_tracking'),
  ))).toMatchObject([{ reason: revocation.reason, actorId: userId }])
  const pendingDownInput = {
    ...importDownPayment, method: 'cash', submissionId: crypto.randomUUID(), amountMinor: 25,
  } as const
  const pendingDownPayment = await recordImportPayment(db, sessionId, draft.id, pendingDownInput)
  if (!pendingDownPayment) throw new Error('Expected a pending payment before cancellation')
  const cancellation = { version: revoked.version, reason: 'Synthetic customer cancellation' }
  const cancellations = await Promise.all([
    cancelImport(db, sessionId, draft.id, cancellation),
    cancelImport(db, sessionId, draft.id, cancellation),
  ])
  const cancelled = cancellations.find(result => result !== null)
  if (!cancelled) throw new Error('Expected a customer import cancellation')
  expect(cancellations.filter(Boolean)).toHaveLength(1)
  expect(await changeImportHold(db, sessionId, draft.id, {
    version: cancelled.version, action: 'hold', reason: 'Cancelled imports cannot be held',
  })).toBeNull()
  expect(await releaseCompanyStockImport(db, sessionId, draft.id, {
    version: cancelled.version, reason: 'Cancelled customer stock remains allocated',
  })).toBeNull()
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, purchased.vehicleId)).get())
    .toMatchObject({ ownerType: 'customer-import', ownerId: draft.id })
  expect(await db.select().from(importPayments).where(eq(importPayments.id, winner.id)).get())
    .toMatchObject({ status: 'verified', reference: winner.reference })
  expect(await db.select().from(businessAuditEvents).where(and(
    eq(businessAuditEvents.entityId, draft.id),
    eq(businessAuditEvents.action, 'cancel_import'),
  ))).toMatchObject([{ reason: cancellation.reason, actorId: userId, resultingVersion: cancelled.version }])
  const release = { version: cancelled.version, reason: 'Synthetic import settlement complete' }
  expect(await releaseCancelledCustomerImport(db, sessionId, draft.id, release)).toBeNull()
  expect(await recordImportPayment(db, sessionId, draft.id, { ...pendingDownInput, submissionId: crypto.randomUUID() })).toBeNull()
  expect(await decideImportPayment(db, sessionId, draft.id, pendingDownPayment.id, verify)).toMatchObject({ status: 'verified' })
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, purchased.vehicleId)).get())
    .toMatchObject({ ownerType: 'customer-import', ownerId: draft.id })
  const remainingAdvances = [
    { reference: pendingDownPayment.reference, amountMinor: pendingDownInput.amountMinor },
    { reference: recordedDownPayment.reference, amountMinor: importDownPayment.amountMinor - 25 },
    { reference: winner.reference, amountMinor: payment.amountMinor },
    { reference: replacement.reference, amountMinor: 199_999_900 },
    { reference: restoredAdvance.reference, amountMinor: 50 },
    { reference: postPurchaseReplacement.reference, amountMinor: 50 },
  ]
  for (const advance of remainingAdvances) {
    const refund = await authorizePaymentRefund(db, sessionId, {
      submissionId: crypto.randomUUID(), paymentReference: advance.reference,
      amountMinor: advance.amountMinor, reason: release.reason,
    })
    if (!refund) throw new Error('Expected an eligible settlement refund')
    expect(await recordRefundExecution(db, sessionId, refund.id, {
      method: 'cash', executionDate: formatColomboDateInput(Date.now()),
    }, `refund-execution-evidence/${refund.id}.pdf`)).toMatchObject({ status: 'executed' })
    expect(await decidePaymentRefund(db, sessionId, refund.id, { decision: 'verify', reason: release.reason }))
      .toMatchObject({ decision: 'verify' })
  }
  await db.update(users).set({ role: 'manager' }).where(eq(users.id, userId))
  expect(await releaseCancelledCustomerImport(db, sessionId, draft.id, release)).toBeNull()
  await db.update(users).set({ role: 'ceo' }).where(eq(users.id, userId))
  const releases = await Promise.all([
    releaseCancelledCustomerImport(db, sessionId, draft.id, release),
    releaseCancelledCustomerImport(db, sessionId, draft.id, release),
  ])
  expect(releases.filter(Boolean)).toEqual([{ id: draft.id, releasedAt: expect.any(Number), version: cancelled.version + 1 }])
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, purchased.vehicleId)).get()).toBeUndefined()
  expect(await db.select().from(vehicleImports).where(eq(vehicleImports.id, draft.id)).get())
    .toMatchObject({ cancelledAt: expect.any(Number), releasedAt: expect.any(Number) })
  const importStatement = await readImportPaymentStatement(db, draft.id)
  if (!importStatement || !('statement' in importStatement)) throw new Error('Expected a standalone import statement')
  expect(importStatement.statement.totals).toMatchObject({ totalMinor: 0, advanceMinor: 0, downPaymentMinor: 0 })
  expect(importStatement.statement.entries.some(entry => entry.stage === 'down_payment' && entry.kind === 'refund')).toBe(true)
}, 20_000)

it('records one incoming vehicle for competing company-stock purchases', async () => {
  const { userId } = await createFixture('valid')
  const now = Date.now()
  const sessionId = crypto.randomUUID()
  const branchId = crypto.randomUUID()
  const importId = crypto.randomUUID()
  await db.update(users).set({ role: 'staff', activatedAt: now, passwordHash: 'synthetic fixture' }).where(eq(users.id, userId))
  await db.insert(userSessions).values({
    id: sessionId, userId, tokenDigest: await digestOpaqueToken(generateOpaqueToken()),
    createdAt: now, expiresAt: now + sessionLifetimeMs,
  })
  await db.insert(branches).values({ id: branchId, name: 'Synthetic import branch' })
  await db.insert(vehicleImports).values({
    id: importId, reference: 'IMP-2025-999999', status: 'confirmed', version: 2,
    type: 'company_stock', vehicleRequirements: 'Synthetic vehicle requirements', createdBy: userId, createdAt: now,
  })
  const vehicle = { branchId, make: 'Synthetic Import', model: importId }
  const input = { version: 2, purchaseDate: '2025-01-01', vehicle }
  const results = await Promise.all([
    recordImportPurchase(db, sessionId, importId, input),
    recordImportPurchase(db, sessionId, importId, input),
  ])
  expect(results.filter(Boolean)).toHaveLength(1)
  const winner = results.find(result => result !== null)
  expect(await db.select().from(vehicleImports).where(eq(vehicleImports.id, importId)).get())
    .toMatchObject({ status: 'purchased', version: 3, vehicleId: winner?.vehicleId })
  expect(await db.select().from(vehicles).where(eq(vehicles.model, vehicle.model)))
    .toMatchObject([{ id: winner?.vehicleId, availabilityRestriction: 'unavailable', publishedAt: null, branchArrivedAt: null }])
  expect(await db.select().from(businessAuditEvents).where(eq(businessAuditEvents.entityId, importId)))
    .toMatchObject([{ action: 'record_purchase', actorId: userId, previousVersion: 2, resultingVersion: 3 }])
}, 15_000)

it('records Bill of Lading decisions only for an eligible CEO and current import version', async ({ onTestFinished }) => {
  const { userId } = await createFixture('valid')
  const now = Date.now()
  const sessionId = crypto.randomUUID()
  const branchId = crypto.randomUUID()
  const importId = crypto.randomUUID()
  await db.update(users).set({ role: 'staff', activatedAt: now, passwordHash: 'synthetic fixture' }).where(eq(users.id, userId))
  await db.insert(userSessions).values({
    id: sessionId, userId, tokenDigest: await digestOpaqueToken(generateOpaqueToken()),
    createdAt: now, expiresAt: now + sessionLifetimeMs,
  })
  await db.insert(branches).values({ id: branchId, name: 'Synthetic shipping branch' })
  const vehicle = await registerVehicle(db, userId, { branchId, make: 'Synthetic', model: 'Shipping fixture' })
  await db.insert(vehicleImports).values({
    id: importId, reference: 'IMP-2025-999998', type: 'company_stock',
    status: 'purchased', version: 3, vehicleId: vehicle.id,
    purchasedAt: Date.parse('2025-01-02T00:00:00+05:30'),
    vehicleRequirements: 'Synthetic shipping vehicle', createdBy: userId, createdAt: now,
  })
  const rejection = { version: 3, decision: 'reject', decisionDate: '2025-01-03', notes: 'Document needs correction' } as const
  expect(await decideImportBillOfLading(db, sessionId, importId, rejection)).toBeNull()
  onTestFinished(async () => {
    await db.update(users).set({ role: 'staff' }).where(eq(users.id, userId))
  })
  await db.update(users).set({ role: 'ceo' }).where(eq(users.id, userId))
  expect(await decideImportBillOfLading(db, sessionId, importId, rejection)).toBeNull()
  await db.update(userSessions).set({ mfaVerifiedAt: now }).where(eq(userSessions.id, sessionId))
  expect(await decideImportBillOfLading(db, sessionId, importId, { ...rejection, decisionDate: '2025-01-01' })).toBeNull()
  expect(await decideImportBillOfLading(db, sessionId, importId, rejection)).toMatchObject({ decision: 'reject', version: 4 })
  expect(await decideImportBillOfLading(db, sessionId, importId, rejection)).toBeNull()

  const approval = { version: 4, decision: 'approve', decisionDate: '2025-01-04' } as const
  const results = await Promise.all([
    decideImportBillOfLading(db, sessionId, importId, approval),
    decideImportBillOfLading(db, sessionId, importId, approval),
  ])
  expect(results.filter(Boolean)).toHaveLength(1)
  expect(await db.select().from(vehicleImports).where(eq(vehicleImports.id, importId)).get())
    .toMatchObject({ version: 5, billOfLadingApprovedAt: Date.parse('2025-01-04T00:00:00+05:30') })
  expect(await db.select().from(importBillOfLadingDecisions)
    .where(eq(importBillOfLadingDecisions.importId, importId))
    .orderBy(importBillOfLadingDecisions.importVersion))
    .toMatchObject([
      { decision: 'reject', importVersion: 3, decidedBy: userId },
      { decision: 'approve', importVersion: 4, decidedBy: userId },
    ])
}, 15_000)

it('records company-stock milestones in order and releases stock only once', async ({ onTestFinished }) => {
  const { userId } = await createFixture('valid')
  const now = Date.now()
  const sessionId = crypto.randomUUID()
  const branchId = crypto.randomUUID()
  const importId = crypto.randomUUID()
  await db.update(users).set({ activatedAt: now, passwordHash: 'synthetic fixture' }).where(eq(users.id, userId))
  await db.insert(userSessions).values({
    id: sessionId, userId, tokenDigest: await digestOpaqueToken(generateOpaqueToken()),
    createdAt: now, expiresAt: now + sessionLifetimeMs,
  })
  await db.insert(branches).values({ id: branchId, name: 'Synthetic shipment branch' })
  const vehicle = await registerVehicle(db, userId, { branchId, make: 'Synthetic', model: 'Shipment fixture' })
  await db.update(vehicles).set({ availabilityRestriction: 'unavailable' }).where(eq(vehicles.id, vehicle.id))
  await db.insert(vehicleImports).values({
    id: importId, reference: 'IMP-2025-999997', type: 'company_stock', status: 'purchased', version: 3,
    vehicleId: vehicle.id, purchasedAt: Date.parse('2025-01-01T00:00:00+05:30'),
    vehicleRequirements: 'Synthetic shipment vehicle', createdBy: userId, createdAt: now,
  })

  const input = { version: 4, method: 'roro', shipmentDate: '2025-01-03', notes: 'Synthetic shipment' } as const
  const arrival = { version: 5, arrivalDate: '2025-01-04', notes: 'Synthetic port arrival' }
  const clearance = { version: 6, clearanceDate: '2025-01-05', notes: 'Synthetic clearance' }
  expect(await recordSriLankaArrival(db, sessionId, importId, { ...arrival, version: 3 })).toBeNull()
  expect(await recordBranchArrival(db, userId, vehicle.id, 1, Date.parse('2025-01-06T00:00:00+05:30'))).toBe(false)
  expect(await recordImportShipment(db, sessionId, importId, { ...input, version: 3 })).toBeNull()
  await db.update(vehicleImports).set({
    version: 4, billOfLadingApprovedAt: Date.parse('2025-01-02T00:00:00+05:30'),
  }).where(eq(vehicleImports.id, importId))
  expect(await recordImportShipment(db, sessionId, importId, { ...input, shipmentDate: '2025-01-01' })).toBeNull()

  const attempts = await Promise.all([
    recordImportShipment(db, sessionId, importId, input),
    recordImportShipment(db, sessionId, importId, input),
  ])
  expect(attempts.filter(Boolean)).toHaveLength(1)
  expect(await recordImportShipment(db, sessionId, importId, { ...input, version: 5 })).toBeNull()
  expect(await db.select().from(importShipments).where(eq(importShipments.importId, importId)))
    .toMatchObject([{ method: 'roro', notes: 'Synthetic shipment', recordedBy: userId }])
  expect(await db.select().from(businessAuditEvents).where(eq(businessAuditEvents.entityId, importId)))
    .toMatchObject([{ action: 'record_shipment', previousVersion: 4, resultingVersion: 5 }])

  expect(await recordSriLankaArrival(db, sessionId, importId, { ...arrival, arrivalDate: '2025-01-02' })).toBeNull()
  expect(await recordCustomsClearance(db, sessionId, importId, { ...clearance, version: 5 })).toBeNull()
  const arrivals = await Promise.all([
    recordSriLankaArrival(db, sessionId, importId, arrival),
    recordSriLankaArrival(db, sessionId, importId, arrival),
  ])
  expect(arrivals.filter(Boolean)).toHaveLength(1)
  expect(await recordSriLankaArrival(db, sessionId, importId, { ...arrival, version: 6 })).toBeNull()
  expect(await db.select().from(importShipments).where(eq(importShipments.importId, importId)).get())
    .toMatchObject({ arrivedInSriLankaAt: Date.parse('2025-01-04T00:00:00+05:30') })
  expect(await db.select().from(businessAuditEvents).where(and(
    eq(businessAuditEvents.entityId, importId),
    eq(businessAuditEvents.action, 'record_sri_lanka_arrival'),
  ))).toMatchObject([{ reason: arrival.notes, previousVersion: 5, resultingVersion: 6 }])

  expect(await recordCustomsClearance(db, sessionId, importId, { ...clearance, clearanceDate: '2025-01-03' })).toBeNull()
  const clearances = await Promise.all([
    recordCustomsClearance(db, sessionId, importId, clearance),
    recordCustomsClearance(db, sessionId, importId, clearance),
  ])
  expect(clearances.filter(Boolean)).toHaveLength(1)
  expect(await recordCustomsClearance(db, sessionId, importId, { ...clearance, version: 7 })).toBeNull()
  expect(await db.select().from(vehicles).where(eq(vehicles.id, vehicle.id)).get()).toMatchObject({
    customsClearedAt: Date.parse('2025-01-05T00:00:00+05:30'), version: 2, branchArrivedAt: null,
  })
  expect(await db.select().from(businessAuditEvents).where(and(
    eq(businessAuditEvents.entityId, importId),
    eq(businessAuditEvents.action, 'record_customs_clearance'),
  ))).toMatchObject([{ reason: clearance.notes, previousVersion: 6, resultingVersion: 7 }])
  expect(await recordBranchArrival(db, userId, vehicle.id, 2, Date.parse('2025-01-04T00:00:00+05:30'))).toBe(false)
  const release = { version: 7, reason: 'Ready for company stock' }
  onTestFinished(async () => {
    await db.update(users).set({ role: 'staff' }).where(eq(users.id, userId))
  })
  await db.update(users).set({ role: 'ceo' }).where(eq(users.id, userId))
  await db.update(userSessions).set({ mfaVerifiedAt: now }).where(eq(userSessions.id, sessionId))
  expect(await releaseCompanyStockImport(db, sessionId, importId, release)).toBeNull()
  expect(await recordBranchArrival(db, userId, vehicle.id, 2, Date.parse('2025-01-06T00:00:00+05:30'))).toBe(true)
  await db.insert(vehicleAllocations).values({
    vehicleId: vehicle.id, ownerType: 'sale', ownerId: crypto.randomUUID(), acquiredAt: now,
  })
  expect(await releaseCompanyStockImport(db, sessionId, importId, release)).toBeNull()
  await db.delete(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicle.id))
  const releases = await Promise.all([
    releaseCompanyStockImport(db, sessionId, importId, release),
    releaseCompanyStockImport(db, sessionId, importId, release),
  ])
  expect(releases.filter(Boolean)).toHaveLength(1)
  expect(await db.select().from(vehicleImports).where(eq(vehicleImports.id, importId)).get())
    .toMatchObject({ version: 8, releasedAt: expect.any(Number) })
  expect(await db.select().from(vehicles).where(eq(vehicles.id, vehicle.id)).get())
    .toMatchObject({ version: 4, availabilityRestriction: null, publishedAt: null })
  expect(await db.select().from(businessAuditEvents).where(and(
    eq(businessAuditEvents.entityId, importId),
    eq(businessAuditEvents.action, 'release_company_stock'),
  ))).toMatchObject([{ reason: release.reason, previousVersion: 7, resultingVersion: 8 }])
}, 15_000)

it('enforces exclusive reservation creation and conversion at the latest approved price', async () => {
  const { userId } = await createFixture('valid')
  const now = Date.now()
  const sessionId = crypto.randomUUID()
  const branchId = crypto.randomUUID()
  await db.update(users).set({ activatedAt: now, passwordHash: 'synthetic fixture' }).where(eq(users.id, userId))
  await db.insert(userSessions).values({
    id: sessionId, userId, tokenDigest: await digestOpaqueToken(generateOpaqueToken()),
    createdAt: now, expiresAt: now + sessionLifetimeMs,
  })
  await db.insert(branches).values({ id: branchId, name: 'Synthetic reservation branch' })
  const vehicle = await registerVehicle(db, userId, { branchId, make: 'Toyota', model: 'Corolla' })
  const customer = await registerCustomer(db, userId, {
    name: 'Synthetic reservation customer', phone: '+94770000009',
    email: 'reservation@example.test', identityType: 'passport', identityNumber: 'TEST-RESERVATION',
  })
  const input = { vehicleId: vehicle.id, customerId: customer.id, expiresAt: now + 60_000 }

  expect(await createReservation(db, sessionId, input)).toBeNull()
  await db.insert(vehicleApprovedPrices).values({
    id: crypto.randomUUID(), vehicleId: vehicle.id, vehicleVersion: 1,
    amountMinor: 3_500_000_000, approvedBy: userId, approvedAt: now, reason: 'Synthetic price fixture',
  })

  const results = await Promise.all([
    createReservation(db, sessionId, input),
    createReservation(db, sessionId, input),
  ])
  const winner = results.find(result => result !== null)
  expect(results.filter(Boolean)).toHaveLength(1)
  if (!winner) throw new Error('Expected one reservation')

  expect(await db.select().from(reservations).where(eq(reservations.vehicleId, vehicle.id)))
    .toMatchObject([{ ...winner, customerId: customer.id, status: 'active' }])
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicle.id)))
    .toMatchObject([{ ownerType: 'reservation', ownerId: winner.id }])
  expect(await db.select().from(businessAuditEvents).where(eq(businessAuditEvents.entityId, winner.id)))
    .toMatchObject([{ entityType: 'reservation', action: 'create', actorId: userId }])

  const reason = 'Synthetic cancellation'
  expect(await cancelReservation(db, sessionId, winner.id, reason)).toBe(false)
  await db.update(users).set({ role: 'manager' }).where(eq(users.id, userId))
  const laterExpiry = input.expiresAt + 60_000
  expect(await extendReservation(db, sessionId, winner.id, input.expiresAt, input.expiresAt, 'Synthetic extension'))
    .toBe(false)
  const extensions = await Promise.all([
    extendReservation(db, sessionId, winner.id, input.expiresAt, laterExpiry, 'Synthetic extension'),
    extendReservation(db, sessionId, winner.id, input.expiresAt, laterExpiry + 60_000, 'Synthetic extension'),
  ])
  expect(extensions.filter(Boolean)).toHaveLength(1)
  expect(await db.select().from(reservations).where(eq(reservations.id, winner.id)).get())
    .toMatchObject({ status: 'active', expiresAt: extensions[0] ? laterExpiry : laterExpiry + 60_000 })
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicle.id)))
    .toMatchObject([{ ownerType: 'reservation', ownerId: winner.id }])
  expect(await db.select().from(businessAuditEvents)
    .where(and(eq(businessAuditEvents.entityId, winner.id), eq(businessAuditEvents.action, 'extend'))))
    .toHaveLength(1)
  const cancellations = await Promise.all([
    cancelReservation(db, sessionId, winner.id, reason),
    cancelReservation(db, sessionId, winner.id, reason),
  ])
  expect(cancellations.filter(Boolean)).toHaveLength(1)
  expect(await db.select().from(reservations).where(eq(reservations.id, winner.id)).get())
    .toMatchObject({ status: 'cancelled' })
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicle.id)))
    .toHaveLength(0)
  expect(await db.select().from(businessAuditEvents)
    .where(and(eq(businessAuditEvents.entityId, winner.id), eq(businessAuditEvents.action, 'cancel'))))
    .toMatchObject([{ actorId: userId, reason }])

  const reservation = await createReservation(db, sessionId, { ...input, expiresAt: Date.now() + 60_000 })
  if (!reservation) throw new Error('Expected a reservation to convert')
  const newPriceId = crypto.randomUUID()
  const newPriceMinor = 4_200_000_000
  await db.insert(vehicleApprovedPrices).values({
    id: newPriceId, vehicleId: vehicle.id, vehicleVersion: 2, amountMinor: newPriceMinor,
    approvedBy: userId, approvedAt: Date.now(), reason: 'Synthetic updated price',
  })
  const plan = { downPaymentMinor: 3_500_000_000, finalSettlementSource: 'both' } as const
  expect(await convertReservationToSale(db, sessionId, reservation.id, { ...plan, expectedApprovedPriceId: crypto.randomUUID() })).toBeNull()
  expect(await convertReservationToSale(db, sessionId, reservation.id, { ...plan, downPaymentMinor: newPriceMinor + 1 })).toBeNull()
  const conversions = await Promise.all([
    convertReservationToSale(db, sessionId, reservation.id, { ...plan, expectedApprovedPriceId: newPriceId }),
    convertReservationToSale(db, sessionId, reservation.id, { ...plan, expectedApprovedPriceId: newPriceId }),
  ])
  const converted = conversions.find(result => result !== null)
  if (!converted) throw new Error('Expected one conversion')
  expect(conversions.filter(Boolean)).toHaveLength(1)
  expect(await db.select().from(sales).where(eq(sales.reservationId, reservation.id)))
    .toMatchObject([{ id: converted.id, approvedVehiclePriceId: newPriceId, sellingPriceMinor: newPriceMinor }])
  expect(await db.select().from(reservations).where(eq(reservations.id, reservation.id)).get())
    .toMatchObject({ status: 'converted' })
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicle.id)))
    .toMatchObject([{ ownerType: 'sale', ownerId: converted.id }])
}, 15_000)

it('expires reservations at the cutoff and only releases their own claims', async () => {
  const { userId } = await createFixture('valid')
  const branchId = crypto.randomUUID()
  await db.insert(branches).values({ id: branchId, name: 'Synthetic expiry branch' })
  const customer = await registerCustomer(db, userId, {
    name: 'Synthetic expiry customer', phone: '+94770000008', email: 'expiry@example.test',
    identityType: 'passport', identityNumber: 'TEST-EXPIRY',
  })
  const cutoff = Date.UTC(2000, 0, 1)
  const identity = { branchId, make: 'Toyota', model: 'Corolla' }
  const fixtures = []

  for (const [index, ownerType] of (['reservation', 'reservation', 'sale'] as const).entries()) {
    const vehicle = await registerVehicle(db, userId, identity)
    const id = crypto.randomUUID()
    const expiresAt = index === 1 ? cutoff + 1 : cutoff
    const createdAt = cutoff - 60_000
    await db.insert(reservations).values({
      id, reference: `RES-2000-00000${index + 1}`, vehicleId: vehicle.id,
      customerId: customer.id, createdBy: userId, createdAt, expiresAt,
      status: ownerType === 'sale' ? 'converted' : 'active',
    })
    await db.insert(vehicleAllocations).values({
      vehicleId: vehicle.id, ownerType, ownerId: ownerType === 'sale' ? crypto.randomUUID() : id,
      acquiredAt: createdAt,
    })
    fixtures.push({ id, vehicleId: vehicle.id, ownerType })
  }

  expect(await queueExpiryReminders(db, cutoff - 24 * 60 * 60 * 1000 - 1)).toBe(0)
  expect(await queueExpiryReminders(db, cutoff)).toBe(1)
  expect(await queueExpiryReminders(db, cutoff)).toBe(0)
  expect(await db.select().from(reservationExpiryReminders)).toMatchObject([
    { reservationId: fixtures[1]?.id, expiresAt: cutoff + 1, queuedAt: cutoff },
  ])

  expect(await expireReservations(db, cutoff)).toEqual({ expired: 1, released: 1 })
  for (const [index, fixture] of fixtures.entries()) {
    const reservation = await db.select().from(reservations).where(eq(reservations.id, fixture.id)).get()
    const allocation = await db.select().from(vehicleAllocations)
      .where(eq(vehicleAllocations.vehicleId, fixture.vehicleId)).get()
    expect(reservation?.status).toBe(['expired', 'active', 'converted'][index])
    expect(allocation?.ownerType).toBe(index === 0 ? undefined : fixture.ownerType)
  }
  expect(await expireReservations(db, cutoff)).toEqual({ expired: 0, released: 0 })
})

it('allows only one vehicle allocation across competing workflow types', async () => {
  const { userId } = await createFixture('valid')
  const branchId = crypto.randomUUID()
  await db.insert(branches).values({ id: branchId, name: 'Synthetic allocation branch' })
  const { id: vehicleId } = await registerVehicle(db, userId, { branchId, make: 'Toyota', model: 'Corolla' })
  const ownerTypes = ['reservation', 'customer-import', 'sale'] as const
  const claims = ownerTypes.map(ownerType => ({
    vehicleId,
    ownerType,
    ownerId: crypto.randomUUID(),
    acquiredAt: Date.now(),
  }))

  const results = await Promise.allSettled(claims.map(claim => db.insert(vehicleAllocations).values(claim).run()))

  expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1)
  const winner = claims[results.findIndex(result => result.status === 'fulfilled')]
  expect(await db.select().from(vehicleAllocations).where(eq(vehicleAllocations.vehicleId, vehicleId)))
    .toEqual([winner])
})

it('requires an approved price and no availability restriction to publish', async () => {
  const { userId } = await createFixture('valid')
  const branchId = crypto.randomUUID()
  const sessionId = crypto.randomUUID()
  const now = Date.now()
  await db.insert(branches).values({ id: branchId, name: 'Synthetic publication branch' })
  const { id } = await registerVehicle(db, userId, { branchId, make: 'Toyota', model: 'Corolla' })
  await db.update(users).set({ activatedAt: now, passwordHash: 'synthetic fixture' }).where(eq(users.id, userId))
  await db.insert(userSessions).values({
    id: sessionId,
    userId,
    tokenDigest: await digestOpaqueToken(generateOpaqueToken()),
    createdAt: now,
    expiresAt: now + sessionLifetimeMs,
  })

  expect(await setVehiclePublication(db, sessionId, id, 1, 'publish')).toBeNull()
  await db.insert(vehicleApprovedPrices).values({
    id: crypto.randomUUID(),
    vehicleId: id,
    vehicleVersion: 1,
    amountMinor: 3_500_000_000,
    approvedBy: userId,
    approvedAt: now,
    reason: 'Synthetic approved price fixture',
  })

  await db.update(vehicles).set({ availabilityRestriction: 'unavailable' }).where(eq(vehicles.id, id))
  expect(await setVehiclePublication(db, sessionId, id, 1, 'publish')).toBeNull()
  await db.update(vehicles).set({ availabilityRestriction: 'archived' }).where(eq(vehicles.id, id))
  expect(await setVehiclePublication(db, sessionId, id, 1, 'publish')).toBeNull()
  await db.update(vehicles).set({ availabilityRestriction: null }).where(eq(vehicles.id, id))

  const results = await Promise.all([
    setVehiclePublication(db, sessionId, id, 1, 'publish'),
    setVehiclePublication(db, sessionId, id, 1, 'publish'),
  ])
  expect(results.filter(Boolean)).toHaveLength(1)
  expect(await db.select().from(vehicles).where(eq(vehicles.id, id)).get())
    .toMatchObject({ publishedAt: expect.any(Number), version: 2 })
  expect(await setVehiclePublication(db, sessionId, id, 1, 'unpublish')).toBeNull()
  expect(await setVehiclePublication(db, sessionId, id, 2, 'unpublish'))
    .toEqual({ publishedAt: null, version: 3 })
  const audit = await db.select().from(businessAuditEvents).where(eq(businessAuditEvents.entityId, id))
  expect(audit.filter(event => event.action === 'publish')).toHaveLength(1)
  expect(audit.filter(event => event.action === 'unpublish')).toHaveLength(1)
})

it('limits each vehicle to ten ordered photo positions', async () => {
  const { userId } = await createFixture('valid')
  const branchId = crypto.randomUUID()
  await db.insert(branches).values({ id: branchId, name: 'Synthetic photo branch' })
  const identity = { branchId, make: 'Toyota', model: 'Corolla' }
  const vehicle = await registerVehicle(db, userId, identity)
  const other = await registerVehicle(db, userId, identity)

  const photo = (vehicleId: string, position: number) => {
    const id = crypto.randomUUID()
    return {
      id,
      vehicleId,
      position,
      imageObjectKey: `vehicles/${vehicleId}/${id}.webp`,
      thumbnailObjectKey: `vehicles/${vehicleId}/${id}-thumbnail.webp`,
    }
  }

  const positions = Array.from({ length: 10 }, (_, index) => index + 1)
  await db.insert(vehiclePhotos).values(positions.map(position => photo(vehicle.id, position)))
  await db.insert(vehiclePhotos).values(photo(other.id, 1))
  await expect(db.insert(vehiclePhotos).values(photo(vehicle.id, 1)).run()).rejects.toThrow()
  await expect(db.insert(vehiclePhotos).values(photo(vehicle.id, 11)).run()).rejects.toThrow()

  const rows = await db.select({ position: vehiclePhotos.position }).from(vehiclePhotos)
    .where(eq(vehiclePhotos.vehicleId, vehicle.id))
    .orderBy(vehiclePhotos.position)
  expect(rows.map(row => row.position)).toEqual(positions)
})

it('records pending proposals and applies only one competing CEO decision', async () => {
  const { userId } = await createFixture('valid')
  const branchId = crypto.randomUUID()
  const sessionId = crypto.randomUUID()
  const now = Date.now()
  await db.insert(branches).values({ id: branchId, name: 'Synthetic proposal branch' })
  const { id } = await registerVehicle(db, userId, { branchId, make: 'Toyota', model: 'Corolla' })
  await db.update(users).set({ activatedAt: now, passwordHash: 'synthetic fixture' }).where(eq(users.id, userId))
  await db.insert(userSessions).values({
    id: sessionId,
    userId,
    tokenDigest: await digestOpaqueToken(generateOpaqueToken()),
    createdAt: now,
    expiresAt: now + sessionLifetimeMs,
  })

  const input = { amount: 3_500_000_001, version: 1, reason: 'Synthetic proposal' }
  expect(await proposeVehiclePrice(db, sessionId, id, input)).toBeNull()
  await db.update(users).set({ role: 'manager' }).where(eq(users.id, userId))
  expect(await proposeVehiclePrice(db, sessionId, id, { ...input, version: 2 })).toBeNull()
  const proposal = await proposeVehiclePrice(db, sessionId, id, input)

  expect(proposal).toMatchObject({ status: 'pending' })
  expect(await db.select().from(vehiclePriceProposals).where(eq(vehiclePriceProposals.vehicleId, id)))
    .toMatchObject([{ id: proposal?.proposalId, amountMinor: input.amount, vehicleVersion: 1, proposedBy: userId }])
  expect(await db.select().from(vehicleApprovedPrices).where(eq(vehicleApprovedPrices.vehicleId, id))).toHaveLength(0)
  expect(await db.select().from(vehicles).where(eq(vehicles.id, id)).get()).toMatchObject({ version: 1 })
  expect(await db.select().from(businessAuditEvents)
    .where(and(eq(businessAuditEvents.entityId, id), eq(businessAuditEvents.action, 'propose_price'))))
    .toMatchObject([{ actorId: userId, previousVersion: 1 }])

  if (!proposal) throw new Error('Expected a pending price proposal')
  const approve = { version: 1, decision: 'approved', reason: 'Synthetic approval' } as const
  expect(await decideVehiclePriceProposal(db, sessionId, id, proposal.proposalId, approve)).toBeNull()

  await db.update(users).set({ role: 'ceo' }).where(eq(users.id, userId))
  try {
    await db.update(userSessions).set({ mfaVerifiedAt: now }).where(eq(userSessions.id, sessionId))
    const results = await Promise.all([
      decideVehiclePriceProposal(db, sessionId, id, proposal.proposalId, approve),
      decideVehiclePriceProposal(db, sessionId, id, proposal.proposalId, {
        version: 1, decision: 'rejected', reason: 'Synthetic rejection',
      }),
    ])
    expect(results.filter(Boolean)).toHaveLength(1)
    const winner = results.find(result => result !== null)
    const approved = winner?.status === 'approved'
    expect(await db.select().from(vehiclePriceProposals).where(eq(vehiclePriceProposals.id, proposal.proposalId)).get())
      .toMatchObject({ status: winner?.status, decidedBy: userId, approvedPriceId: winner?.approvedPriceId })
    const prices = await db.select().from(vehicleApprovedPrices).where(eq(vehicleApprovedPrices.vehicleId, id))
    expect(prices).toHaveLength(approved ? 1 : 0)
    if (approved) expect(prices[0]).toMatchObject({ amountMinor: input.amount, vehicleVersion: 2 })
    expect(await db.select().from(vehicles).where(eq(vehicles.id, id)).get())
      .toMatchObject({ version: approved ? 2 : 1 })
    expect(await db.select().from(businessAuditEvents)
      .where(eq(businessAuditEvents.entityId, proposal.proposalId))).toHaveLength(1)
  } finally {
    await db.update(users).set({ role: 'manager' }).where(eq(users.id, userId))
  }
})

it('records only one approved price for concurrent writes against the same vehicle version', async () => {
  const { userId } = await createFixture('valid')
  const sessionId = crypto.randomUUID()
  const branchId = crypto.randomUUID()
  const now = Date.now()
  await db.insert(branches).values({ id: branchId, name: 'Synthetic price branch' })
  const { id } = await registerVehicle(db, userId, { branchId, make: 'Toyota', model: 'Corolla' })
  await db.update(users).set({ role: 'ceo', activatedAt: now, passwordHash: 'synthetic fixture' })
    .where(eq(users.id, userId))

  try {
    await db.insert(userSessions).values({
      id: sessionId,
      userId,
      tokenDigest: await digestOpaqueToken(generateOpaqueToken()),
      createdAt: now,
      expiresAt: now + sessionLifetimeMs,
      mfaVerifiedAt: now,
    })
    const results = await Promise.all([100, 200].map(amount =>
      setVehiclePrice(db, sessionId, id, { amount, version: 1, reason: 'Synthetic price' })))

    expect(results.filter(Boolean)).toHaveLength(1)
    expect(await db.select().from(vehicles).where(eq(vehicles.id, id)).get()).toMatchObject({ version: 2 })
    expect(await db.select().from(businessAuditEvents)
      .where(and(eq(businessAuditEvents.entityId, id), eq(businessAuditEvents.action, 'set_approved_price'))))
      .toMatchObject([{ actorId: userId, previousVersion: 1, resultingVersion: 2 }])
  } finally {
    await db.update(users).set({ role: 'staff' }).where(eq(users.id, userId))
  }
})

it('records branch arrival once and audits the winning vehicle version', async () => {
  const { userId: actorId } = await createFixture('valid')
  const branchId = crypto.randomUUID()
  await db.insert(branches).values({ id: branchId, name: 'Synthetic arrival branch' })
  const { id } = await registerVehicle(db, actorId, { branchId, make: 'Toyota', model: 'Corolla' })
  const dates = [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2)]
  const results = await Promise.all(dates.map(date => recordBranchArrival(db, actorId, id, 1, date)))
  const winningDate = dates[results.indexOf(true)]

  expect(results.filter(Boolean)).toHaveLength(1)
  expect(await recordBranchArrival(db, actorId, id, 2, dates[0])).toBe(false)
  expect(await db.select().from(vehicles).where(eq(vehicles.id, id)).get())
    .toMatchObject({ branchArrivedAt: winningDate, customsClearedAt: null, version: 2 })
  expect(await db.select().from(businessAuditEvents)
    .where(and(eq(businessAuditEvents.entityId, id), eq(businessAuditEvents.action, 'record_branch_arrival'))))
    .toMatchObject([{ actorId, previousVersion: 1, resultingVersion: 2 }])
})

it('preserves omitted listing fields and saves explicit edits', async () => {
  const { userId: actorId } = await createFixture('valid')
  const branchId = crypto.randomUUID()
  await db.insert(branches).values({ id: branchId, name: 'Synthetic listing branch' })
  const identity = { branchId, make: 'Toyota', model: 'Corolla' }
  const { id } = await registerVehicle(db, actorId, {
    ...identity,
    listingTitle: 'Synthetic listing',
    listingFeatures: ['Cruise control'],
    negotiable: true,
  })

  await expect(editVehicle(db, actorId, id, 1, {
    ...identity,
    listingFeatures: ['Parking sensors'],
    negotiable: false,
  })).resolves.toEqual({ id, version: 2 })
  expect(await db.select().from(vehicles).where(eq(vehicles.id, id)).get()).toMatchObject({
    listingTitle: 'Synthetic listing',
    listingFeatures: ['Parking sensors'],
    negotiable: false,
  })
})

it('applies one concurrent edit and records only the winning vehicle version', async () => {
  const { userId: actorId } = await createFixture('valid')
  const branchId = crypto.randomUUID()
  await db.insert(branches).values({ id: branchId, name: 'Synthetic edit branch' })
  const identity = { branchId, make: 'Toyota', model: 'Corolla' }
  const vehicle = await registerVehicle(db, actorId, identity)
  const edits = ['First grade', 'Second grade']

  const results = await Promise.all(edits.map(grade =>
    editVehicle(db, actorId, vehicle.id, 1, { ...identity, grade })))

  expect(results.filter(result => result !== null)).toEqual([{ id: vehicle.id, version: 2 }])
  expect(await db.select().from(vehicles).where(eq(vehicles.id, vehicle.id)).get())
    .toMatchObject({ grade: edits[results.findIndex(result => result !== null)], version: 2, reference: vehicle.reference })
  const audit = await db.select().from(businessAuditEvents)
    .where(and(eq(businessAuditEvents.entityId, vehicle.id), eq(businessAuditEvents.action, 'edit_identity')))
  expect(audit).toMatchObject([{ actorId, previousVersion: 1, resultingVersion: 2 }])
})

it('registers a vehicle with an audit event and rejects a duplicate chassis', async () => {
  const { userId: actorId } = await createFixture('valid')
  const branchId = crypto.randomUUID()
  await db.insert(branches).values({ id: branchId, name: 'Synthetic inventory branch' })
  const identity = { branchId, make: 'Toyota', model: 'Corolla', chassis: 'TEST-001' }

  const registered = await registerVehicle(db, actorId, identity)
  expect(registered.reference).toMatch(/^VEH-\d{4}-\d{6}$/)
  expect(await db.select().from(vehicles).where(eq(vehicles.id, registered.id)).get())
    .toMatchObject({ ...registered, ...identity })
  expect(await db.select().from(businessAuditEvents).where(eq(businessAuditEvents.entityId, registered.id)).get())
    .toMatchObject({ actorId, action: 'register', entityType: 'vehicle' })

  await expect(registerVehicle(db, actorId, { ...identity, chassis: 'test-001' })).rejects.toThrow()
  expect(await db.select().from(vehicles).where(eq(vehicles.branchId, branchId))).toHaveLength(1)
  expect(await db.select().from(businessAuditEvents).where(eq(businessAuditEvents.actorId, actorId))).toHaveLength(1)
})

it('commits a business write with its audit event and rolls it back when the audit insert fails', async () => {
  const { userId: actorId } = await createFixture('valid')
  const branchId = crypto.randomUUID()
  const eventId = crypto.randomUUID()
  const occurredAt = Date.now()
  const event = {
    id: eventId,
    entityType: 'branch',
    entityId: branchId,
    action: 'create',
    actorId,
    occurredAt,
  }

  await db.batch([
    db.insert(branches).values({ id: branchId, name: 'Synthetic branch' }),
    db.insert(businessAuditEvents).values(event),
  ])

  expect(await db.select().from(branches).where(eq(branches.id, branchId)).get())
    .toMatchObject({ name: 'Synthetic branch' })
  expect(await db.select().from(businessAuditEvents).where(eq(businessAuditEvents.id, eventId)).get())
    .toMatchObject(event)

  const failedEventId = crypto.randomUUID()
  await expect(db.batch([
    db.update(branches).set({ name: 'Uncommitted branch name' }).where(eq(branches.id, branchId)),
    db.insert(businessAuditEvents).values({
      ...event,
      id: failedEventId,
      action: 'rename',
      actorId: crypto.randomUUID(),
    }),
  ])).rejects.toThrow()

  expect(await db.select().from(branches).where(eq(branches.id, branchId)).get())
    .toMatchObject({ name: 'Synthetic branch' })
  expect(await db.select().from(businessAuditEvents).where(eq(businessAuditEvents.entityId, branchId)))
    .toMatchObject([event])
})

it('preserves phone audit history across concurrent edits and rejects revoked sessions', async () => {
  const { userId, token } = await createFixture('valid')
  const password = 'synthetic phone change password'
  const originalPhone = '0000000000'
  const newPhones = ['0000000001', '0000000002']
  expect(await redeemInvitation(db, token, password)).toBe(true)

  const login = await signIn(db, { username: `test-${userId}`, password })
  const session = login && await resolveSession(db, login.token)
  if (!login || !session) throw new Error('Expected an active Staff session')

  const binding = db.$client
  expect(await changePhone(binding, session.id, originalPhone)).toBe(false)
  expect(await Promise.all(newPhones.map(phone => changePhone(binding, session.id, phone))))
    .toEqual([true, true])

  expect(await revokeSession(db, login.token)).toBe(true)
  expect(await changePhone(binding, session.id, '0000000003')).toBe(false)

  const changes = await db.select().from(accountPhoneChanges).where(eq(accountPhoneChanges.userId, userId))
  expect(changes).toHaveLength(2)
  expect(changes.map(change => change.newPhone).sort()).toEqual(newPhones)
  const first = changes.find(change => change.previousPhone === originalPhone)
  const second = changes.find(change => change.previousPhone === first?.newPhone)
  if (!second) throw new Error('Expected the second change to start with the first change’s number')

  const account = await db.select({ phone: users.phone }).from(users).where(eq(users.id, userId)).get()
  expect(account?.phone).toBe(second.newPhone)
}, 15_000)

it('allows one concurrent password change and invalidates previous access', async () => {
  const { userId, token } = await createFixture('valid')
  const currentPassword = 'synthetic current password'
  const newPasswords = ['synthetic first replacement', 'synthetic second replacement'] as const
  const username = `test-${userId}`
  expect(await redeemInvitation(db, token, currentPassword)).toBe(true)

  const login = await signIn(db, { username, password: currentPassword })
  const session = login && await resolveSession(db, login.token)
  if (!login || !session) throw new Error('Expected a signed-in Staff account')

  const resetDelivery = vi.fn(() => Promise.resolve())
  await requestPasswordReset(db, `${userId}@example.test`, resetDelivery)
  expect(resetDelivery).toHaveBeenCalledOnce()

  expect(await changePassword(db, session, 'incorrect current password', newPasswords[0])).toBe(false)
  const results = await Promise.all(newPasswords.map(password => changePassword(db, session, currentPassword, password)))

  expect(results.filter(Boolean)).toHaveLength(1)
  expect(await db.select().from(accountPasswordChanges).where(eq(accountPasswordChanges.userId, userId))).toHaveLength(1)
  expect(await resolveSession(db, login.token)).toBeNull()
  expect(await db.select().from(passwordResetTokens).where(eq(passwordResetTokens.userId, userId)).get()).toBeUndefined()
  expect(await verifyLogin(db, username, currentPassword)).toBeNull()
  const winningPassword = results[0] ? newPasswords[0] : newPasswords[1]
  expect(await verifyLogin(db, username, winningPassword)).toMatchObject({ userId })
}, 15_000)

it('uses the same reset reply for all accounts and replaces an older reset token', async () => {
  const { userId, token: invitation } = await createFixture('valid')
  const email = `${userId}@example.test`
  const deliver = vi.fn<(address: string, token: string) => Promise<string>>()
    .mockResolvedValueOnce('synthetic-reset-acceptance-1')
    .mockResolvedValueOnce('synthetic-reset-acceptance-2')

  expect(await requestPasswordReset(db, 'unknown@example.test', deliver)).toBe(passwordResetReply)
  expect(await requestPasswordReset(db, email, deliver)).toBe(passwordResetReply)
  expect(deliver).not.toHaveBeenCalled()

  expect(await redeemInvitation(db, invitation, 'synthetic original password')).toBe(true)
  expect(await requestPasswordReset(db, email.toUpperCase(), deliver)).toBe(passwordResetReply)
  expect(await requestPasswordReset(db, email, deliver)).toBe(passwordResetReply)
  expect(deliver).toHaveBeenCalledTimes(2)

  const resetDelivery = await readPasswordResetEmailDelivery(db, 1, 'accepted')
  expect(resetDelivery.attempts.map(attempt => attempt.providerMessageId))
    .toEqual(expect.arrayContaining(['synthetic-reset-acceptance-1', 'synthetic-reset-acceptance-2']))
  expect(JSON.stringify(resetDelivery)).not.toContain(email)
  expect(JSON.stringify(resetDelivery)).not.toContain(userId)

  const first = deliver.mock.calls[0]
  const replacement = deliver.mock.calls[1]

  if (!first || !replacement) {
    throw new Error('Expected two reset delivery requests')
  }

  expect(first[0]).toBe(email)
  expect(replacement[0]).toBe(email)
  expect(replacement[1]).not.toBe(first[1])

  const stored = await db.select().from(passwordResetTokens)
    .where(eq(passwordResetTokens.userId, userId)).get()

  expect(stored?.tokenDigest).toBe(await digestOpaqueToken(replacement[1]))
  expect((stored?.expiresAt ?? 0) - (stored?.createdAt ?? 0)).toBe(passwordResetLifetimeMs)
  expect(await redeemPasswordReset(db, first[1], 'synthetic obsolete reset password')).toBe(false)
  expect(await redeemPasswordReset(db, replacement[1], 'synthetic replacement password')).toBe(true)

  await db.update(users).set({ disabledAt: Date.now() }).where(eq(users.id, userId))
  expect(await requestPasswordReset(db, email, deliver)).toBe(passwordResetReply)
  expect(deliver).toHaveBeenCalledTimes(2)
})



it('claims only one password-reset send while a concurrent request is in flight', async () => {
  const { userId, token } = await createFixture('valid')
  expect(await redeemInvitation(db, token, 'synthetic initial password')).toBe(true)
  const delivery = Promise.withResolvers<string>()
  const deliver = vi.fn(() => delivery.promise)
  const first = requestPasswordReset(db, `${userId}@example.test`, deliver)
  try {
    await vi.waitFor(() => expect(deliver).toHaveBeenCalledOnce())
    expect(await requestPasswordReset(db, `${userId}@example.test`, deliver)).toBe(passwordResetReply)
    expect(deliver).toHaveBeenCalledOnce()
  } finally {
    delivery.resolve('synthetic-concurrent-acceptance')
    await first
  }
}, 15_000)

it('resets a password once and revokes pre-reset sessions and enrollment challenges', async () => {
  const { userId, token: invitation } = await createFixture('valid')
  const username = `test-${userId}`
  const password = 'synthetic original password'

  expect(await redeemInvitation(db, invitation, password)).toBe(true)
  const sessions = await Promise.all([
    signIn(db, { username, password }),
    signIn(db, { username, password }),
  ])

  const [firstSession, secondSession] = sessions

  if (!firstSession || !secondSession) {
    throw new Error('Expected two sessions before the reset')
  }

  const token = generateOpaqueToken()
  const now = Date.now()
  await db.insert(passwordResetTokens).values({
    userId,
    tokenDigest: await digestOpaqueToken(token),
    createdAt: now - passwordResetLifetimeMs,
    expiresAt: now,
  })
  await db.insert(totpEnrollmentChallenges).values({
    userId,
    tokenDigest: await digestOpaqueToken(generateOpaqueToken()),
    createdAt: now,
    expiresAt: now + 300_000,
  })

  expect(await redeemPasswordReset(db, token, 'synthetic expired reset password')).toBe(false)
  expect(await resolveSession(db, firstSession.token)).toMatchObject({ userId })
  expect(await db.select().from(passwordResetTokens).where(eq(passwordResetTokens.userId, userId)).get())
    .toMatchObject({ consumedAt: null, redemptionId: null })

  await db.update(passwordResetTokens)
    .set({ createdAt: now, expiresAt: now + passwordResetLifetimeMs })
    .where(eq(passwordResetTokens.userId, userId))

  const candidates = ['synthetic first reset password', 'synthetic second reset password']
  const results = await Promise.all(candidates.map(candidate => redeemPasswordReset(db, token, candidate)))
  const winner = candidates[results.indexOf(true)]

  expect(results.filter(Boolean)).toHaveLength(1)

  if (!winner) {
    throw new Error('Expected one reset to win')
  }

  expect(await verifyLogin(db, username, winner)).toMatchObject({ userId })
  expect(await verifyLogin(db, username, password)).toBeNull()
  expect(await redeemPasswordReset(db, token, 'synthetic replay password')).toBe(false)
  expect(await resolveSession(db, firstSession.token)).toBeNull()
  expect(await resolveSession(db, secondSession.token)).toBeNull()
  expect(await db.select().from(totpEnrollmentChallenges)
    .where(eq(totpEnrollmentChallenges.userId, userId)).get()).toBeUndefined()
})

it('records provider acceptance separately and preserves the first receipt', async () => {
  const { invitationId } = await createFixture('valid')
  const acceptedAt = Date.now()
  const findReceipt = () => db.select().from(invitationEmailAcceptances)
    .where(eq(invitationEmailAcceptances.invitationId, invitationId)).get()

  expect(await findReceipt()).toBeUndefined()
  await expect(recordInvitationEmailAcceptance(db, invitationId, ' ', acceptedAt))
    .rejects.toThrow('Email provider acceptance ID is required')
  await expect(recordInvitationEmailAcceptance(db, crypto.randomUUID(), 'unknown-invitation', acceptedAt))
    .rejects.toThrow()
  expect(await recordInvitationEmailAcceptance(db, invitationId, 'first-receipt', acceptedAt)).toBe(true)
  expect(await recordInvitationEmailAcceptance(db, invitationId, 'later-receipt', acceptedAt + 1)).toBe(false)
  expect(await findReceipt()).toEqual({
    invitationId,
    providerMessageId: 'first-receipt',
    acceptedAt,
  })
})

it('confirms TOTP with a current challenge and accepts each later login step once', async () => {
  const { userId } = await createFixture('valid')
  const key = await importTotpEncryptionKey('ab'.repeat(32))
  const username = `test-${userId}`
  const password = 'synthetic enrollment password'

  expect(await confirmTotpEnrollment(db, key, 'a'.repeat(64), '287082')).toBe(false)

  await db.update(users).set({
    role: 'ceo',
    activatedAt: Date.now(),
    passwordHash: await hashPassword(password),
  }).where(eq(users.id, userId))

  expect(await issueTotpEnrollmentChallenge(db, username, 'incorrect password')).toBeNull()
  const first = await issueTotpEnrollmentChallenge(db, username, password)
  const replacement = await issueTotpEnrollmentChallenge(db, username, password)

  if (!first || !replacement) {
    throw new Error('Expected the active CEO to receive enrollment challenges')
  }

  const stored = await db.select().from(totpEnrollmentChallenges)
    .where(eq(totpEnrollmentChallenges.userId, userId)).get()

  expect(replacement.token).not.toBe(first.token)
  expect(stored?.tokenDigest).toBe(await digestOpaqueToken(replacement.token))
  expect(stored?.tokenDigest).not.toBe(replacement.token)
  expect(stored?.expiresAt).toBe(replacement.expiresAt)
  expect(replacement.expiresAt - (stored?.createdAt ?? 0)).toBe(300_000)

  expect(await startTotpEnrollment(db, key, first.token)).toBeNull()
  const [setup, retry] = await Promise.all([
    startTotpEnrollment(db, key, replacement.token),
    startTotpEnrollment(db, key, replacement.token),
  ])

  if (!setup) {
    throw new Error('Expected the current challenge to start enrollment')
  }

  expect(retry).toEqual(setup)
  expect(setup.secret).toMatch(/^[A-Z2-7]{32}$/)
  const uri = new URL(setup.uri)
  expect(uri.protocol).toBe('otpauth:')
  expect(uri.hostname).toBe('totp')
  expect(uri.searchParams.get('secret')).toBe(setup.secret)
  expect(uri.searchParams.get('issuer')).toBe('SSP Motor Trading')

  const enrollment = await db.select().from(userTotp).where(eq(userTotp.userId, userId)).get()

  if (!enrollment) {
    throw new Error('Expected an encrypted enrollment in D1')
  }

  expect(enrollment.encryptedSecret).not.toContain(setup.secret)
  expect(enrollment).toMatchObject({ confirmedAt: null, lastAcceptedStep: null })

  const secret = await decryptTotpSecret(key, userId, enrollment.encryptedSecret)
  const now = replacement.expiresAt - 300_000
  const step = Math.floor(now / 30_000)
  const clock = () => now
  function codeForStep(timeStep: number) {
    const counter = Buffer.alloc(8)
    counter.writeBigUInt64BE(BigInt(timeStep))
    const digest = createHmac('sha1', secret).update(counter).digest()
    const offset = digest.readUInt8(digest.length - 1) & 0x0f
    const value = (digest.readUInt32BE(offset) & 0x7fff_ffff) % 1_000_000
    return String(value).padStart(6, '0')
  }

  const code = codeForStep(step)
  const wrongCode = String((Number(code) + 1) % 1_000_000).padStart(6, '0')

  expect(await verifyLoginTotp(db, key, userId, code, now)).toBe(false)
  expect(await confirmTotpEnrollment(db, key, first.token, code, clock)).toBe(false)
  expect(await confirmTotpEnrollment(db, key, replacement.token, wrongCode, clock)).toBe(false)
  expect(await confirmTotpEnrollment(db, key, replacement.token, code, () => replacement.expiresAt))
    .toBe(false)

  let timeReads = 0
  const expiresDuringVerification = () => timeReads++ === 0 ? now : replacement.expiresAt
  expect(await confirmTotpEnrollment(db, key, replacement.token, code, expiresDuringVerification))
    .toBe(false)
  expect(await db.select().from(userTotp).where(eq(userTotp.userId, userId)).get())
    .toMatchObject({ confirmedAt: null, lastAcceptedStep: null })

  const results = await Promise.all([
    confirmTotpEnrollment(db, key, replacement.token, code, clock),
    confirmTotpEnrollment(db, key, replacement.token, code, clock),
  ])

  expect(results.filter(Boolean)).toHaveLength(1)
  expect(await db.select().from(userTotp).where(eq(userTotp.userId, userId)).get())
    .toMatchObject({ confirmedAt: now, lastAcceptedStep: step })
  expect(await confirmTotpEnrollment(db, key, replacement.token, code, clock)).toBe(false)
  expect(await startTotpEnrollment(db, key, replacement.token)).toBeNull()
  expect(await issueTotpEnrollmentChallenge(db, username, password)).toBeNull()

  expect(await verifyLoginTotp(db, key, userId, code, now)).toBe(false)

  const loginStep = step + 3
  const loginTime = loginStep * 30_000
  const loginCode = codeForStep(loginStep)
  const loginResults = await Promise.all([
    verifyLoginTotp(db, key, userId, loginCode, loginTime),
    verifyLoginTotp(db, key, userId, loginCode, loginTime),
  ])

  expect(loginResults.filter(Boolean)).toHaveLength(1)
  expect(await db.select().from(userTotp).where(eq(userTotp.userId, userId)).get())
    .toMatchObject({ confirmedAt: now, lastAcceptedStep: loginStep })

  expect(await signIn(db, { username, password })).toBeNull()

  const signInStep = loginStep + 3
  const signInTime = signInStep * 30_000
  const totpCode = codeForStep(signInStep)
  const credentials = { username, password, totpCode }
  const signInClock = () => signInTime

  expect(await signIn(db, { ...credentials, password: 'incorrect password' }, key, signInClock))
    .toBeNull()
  const session = await signIn(db, credentials, key, signInClock)

  if (!session) {
    throw new Error('Expected a session after password and TOTP verification')
  }

  expect(session.expiresAt).toBe(signInTime + sessionLifetimeMs)
  expect(await resolveSession(db, session.token, signInTime))
    .toMatchObject({ userId, role: 'ceo', expiresAt: session.expiresAt })
  expect(await signIn(db, credentials, key, signInClock)).toBeNull()

  const codeSets = await Promise.all([
    issueRecoveryCodes(db, session.token, signInTime),
    issueRecoveryCodes(db, session.token, signInTime),
  ])

  expect(codeSets.filter(Boolean)).toHaveLength(1)
  const codes = codeSets.find(set => set !== null)
  const firstRecoveryCode = codes?.[0]

  if (!codes || !firstRecoveryCode) {
    throw new Error('Expected an initial set of recovery codes')
  }

  expect(codes).toHaveLength(8)
  const storedCodes = await db.select().from(userRecoveryCodes)
    .where(eq(userRecoveryCodes.userId, userId))
  expect(storedCodes).toHaveLength(8)
  expect(storedCodes.map(row => row.codeDigest))
    .toContain(await digestOpaqueToken(firstRecoveryCode.replaceAll('-', '')))
  expect(storedCodes.map(row => row.codeDigest)).not.toContain(firstRecoveryCode)

  expect(await consumeRecoveryCode(db, crypto.randomUUID(), firstRecoveryCode)).toBe(false)
  const recoveryResults = await Promise.all([
    consumeRecoveryCode(db, userId, firstRecoveryCode, signInTime),
    consumeRecoveryCode(db, userId, firstRecoveryCode.toUpperCase(), signInTime),
  ])
  expect(recoveryResults.filter(Boolean)).toHaveLength(1)
  expect(await consumeRecoveryCode(db, userId, firstRecoveryCode, signInTime)).toBe(false)

  const recoveryCode = codes[1]

  if (!recoveryCode) {
    throw new Error('Expected a second recovery code for sign-in')
  }

  const recoveryCredentials = { username, password, recoveryCode }
  expect(await signIn(db, { ...recoveryCredentials, password: 'incorrect password' }, key, signInClock))
    .toBeNull()
  expect(await signIn(db, { ...recoveryCredentials, totpCode }, key, signInClock)).toBeNull()

  const recoverySessions = await Promise.all([
    signIn(db, recoveryCredentials, undefined, signInClock),
    signIn(db, recoveryCredentials, undefined, signInClock),
  ])
  const recovered = recoverySessions.find(result => result !== null)
  expect(recoverySessions.filter(Boolean)).toHaveLength(1)

  if (!recovered) {
    throw new Error('Expected one session from recovery-code sign-in')
  }

  expect(await resolveSession(db, recovered.token, signInTime)).toMatchObject({ userId, role: 'ceo' })
  expect(await signIn(db, recoveryCredentials, undefined, signInClock)).toBeNull()

  await db.update(users).set({ disabledAt: loginTime }).where(eq(users.id, userId))
  expect(await verifyLoginTotp(db, key, userId, codeForStep(loginStep + 1), loginTime + 30_000))
    .toBe(false)
  expect(await resolveSession(db, session.token, signInTime)).toBeNull()
}, 15_000)

it('enforces fixed session expiry, current account eligibility, and one-time revocation', async () => {
  const { userId } = await createFixture('valid')
  const createdAt = Date.now()
  const expiresAt = createdAt + sessionLifetimeMs
  const token = generateOpaqueToken()
  const id = crypto.randomUUID()
  const fixture = { id, userId, tokenDigest: await digestOpaqueToken(token), createdAt, expiresAt }

  await expect(db.insert(userSessions).values({ ...fixture, expiresAt: expiresAt + 1 }))
    .rejects.toThrow()
  await db.insert(userSessions).values(fixture)

  expect(await resolveSession(db, token, createdAt)).toBeNull()

  await db.update(users).set({
    activatedAt: createdAt,
    passwordHash: 'synthetic session fixture',
  }).where(eq(users.id, userId))

  expect(await resolveSession(db, token, createdAt - 1)).toBeNull()
  expect(await resolveSession(db, token, expiresAt - 1)).toEqual({
    id, userId, role: 'staff', expiresAt,
  })
  expect(await resolveSession(db, token, expiresAt)).toBeNull()

  await db.update(users).set({ role: 'admin' }).where(eq(users.id, userId))

  expect(await resolveSession(db, token, createdAt)).toBeNull()

  await db.update(userSessions).set({ mfaVerifiedAt: createdAt }).where(eq(userSessions.id, id))
  expect(await resolveSession(db, token, createdAt)).toMatchObject({ role: 'admin' })
  await db.update(users).set({ role: 'staff', disabledAt: createdAt + 1 }).where(eq(users.id, userId))

  expect(await resolveSession(db, token, createdAt + 1)).toBeNull()
  await db.update(users).set({ disabledAt: null }).where(eq(users.id, userId))

  expect(await revokeSession(db, token, createdAt + 1)).toBe(true)
  expect(await resolveSession(db, token, createdAt + 1)).toBeNull()
  expect(await revokeSession(db, token, createdAt + 2)).toBe(false)
  expect(await db.select().from(userSessions).where(eq(userSessions.id, id)).get())
    .toMatchObject({ revokedAt: createdAt + 1, expiresAt })
})

describe('invitation redemption in D1', () => {
  it('accepts exactly one concurrent attempt and preserves the winning password', async () => {
    const { userId, invitationId, token } = await createFixture('valid')
    const passwords = ['synthetic first password', 'synthetic second password']
    const results = await Promise.all(
      passwords.map(password => redeemInvitation(db, token, password)),
    )

    expect(results.filter(Boolean)).toHaveLength(1)

    const account = await db.select().from(users).where(eq(users.id, userId)).get()
    const invitation = await db.select().from(userInvitations)
      .where(eq(userInvitations.id, invitationId)).get()

    const winningPassword = passwords[results.indexOf(true)]

    if (!account?.passwordHash || !winningPassword) {
      throw new Error('Expected the winning attempt to store a password hash')
    }

    expect(await verifyPassword(winningPassword, account.passwordHash)).toBe(true)
    expect(account.activatedAt).toEqual(expect.any(Number))
    expect(invitation?.consumedAt).toBe(account.activatedAt)
    expect(invitation?.redemptionId).toEqual(expect.any(String))

    expect(await redeemInvitation(db, token, 'synthetic replay password')).toBe(false)

    const afterReplay = await db.select().from(users).where(eq(users.id, userId)).get()
    expect(afterReplay?.passwordHash).toBe(account.passwordHash)
  })

  it.each(['expired', 'revoked'] as const)('rejects a %s invitation without changing either row', async (state) => {
    const { userId, invitationId, token } = await createFixture(state)

    expect(await redeemInvitation(db, token, 'synthetic test password')).toBe(false)

    const account = await db.select().from(users).where(eq(users.id, userId)).get()
    const invitation = await db.select().from(userInvitations)
      .where(eq(userInvitations.id, invitationId)).get()

    expect(account?.activatedAt).toBeNull()
    expect(account?.passwordHash).toBeNull()
    expect(invitation?.consumedAt).toBeNull()
    expect(invitation?.redemptionId).toBeNull()
  })

  it('creates one pending Admin and one invitation under concurrent setup', async () => {
  const attempts = ['first', 'second'].map(label => bootstrapAdmin(db.$client, {
    name: 'Synthetic Admin',
    username: `bootstrap-${label}`,
    email: `bootstrap-${label}@example.test`,
    phone: '0000000000',
  }))

  const results = await Promise.all(attempts)
  const created = results.find(result => result !== null)

  expect(results.filter(result => result !== null)).toHaveLength(1)

  if (!created) {
    throw new Error('Expected one successful Admin bootstrap')
  }

  const admins = await db.select().from(users).where(eq(users.role, 'admin'))
  const invitations = await db.select().from(userInvitations)
    .where(eq(userInvitations.userId, created.userId))

  expect(admins).toHaveLength(1)
  expect(admins[0]?.id).toBe(created.userId)
  expect(admins[0]?.activatedAt).toBeNull()
  expect(admins[0]?.passwordHash).toBeNull()
  expect(invitations).toHaveLength(1)
  expect(invitations[0]?.tokenDigest).not.toBe(created.token)
  })

  it('verifies an active account and rejects pending, unknown, or disabled accounts', async () => {
  const { userId, token } = await createFixture('valid')
  const username = `test-${userId}`
  const password = 'synthetic login password'

  expect(await verifyLogin(db, username, password)).toBeNull()
  expect(await verifyLogin(db, 'unknown-user', password)).toBeNull()

  expect(await redeemInvitation(db, token, password)).toBe(true)

  expect(await verifyLogin(db, username.toUpperCase(), password)).toEqual({
    userId,
    requiresTotp: false,
  })
  expect(await verifyLogin(db, username, 'incorrect password')).toBeNull()

  const now = Date.now()
  const session = await signIn(db, { username, password }, undefined, () => now)

  if (!session) {
    throw new Error('Expected a session for the active Staff account')
  }

  const storedSession = await db.select().from(userSessions)
    .where(eq(userSessions.userId, userId)).get()

  expect(storedSession).toMatchObject({
    tokenDigest: await digestOpaqueToken(session.token),
    mfaVerifiedAt: null,
    expiresAt: now + sessionLifetimeMs,
  })
  expect(await resolveSession(db, session.token, now))
    .toMatchObject({ userId, role: 'staff' })

  await db.update(users).set({ disabledAt: Date.now() }).where(eq(users.id, userId))

  expect(await verifyLogin(db, username, password)).toBeNull()
  expect(await signIn(db, { username, password })).toBeNull()
  })
})

it('audits one concurrent deactivation and revokes the affected sessions', async () => {
  const { userId: adminId } = await createFixture('valid')
  const { userId } = await createFixture('valid')
  const now = Date.now()
  const adminToken = generateOpaqueToken()
  const staffToken = generateOpaqueToken()

  await db.update(users).set({ activatedAt: now, passwordHash: 'synthetic fixture' })
    .where(eq(users.id, userId))
  await db.update(users).set({ role: 'admin', activatedAt: now, passwordHash: 'synthetic fixture' })
    .where(eq(users.id, adminId))
  await db.insert(userSessions).values([
    { id: crypto.randomUUID(), userId: adminId, tokenDigest: await digestOpaqueToken(adminToken), createdAt: now, expiresAt: now + sessionLifetimeMs, mfaVerifiedAt: now },
    { id: crypto.randomUUID(), userId, tokenDigest: await digestOpaqueToken(staffToken), createdAt: now, expiresAt: now + sessionLifetimeMs },
  ])

  expect(await resolveSession(db, staffToken)).toMatchObject({ userId })
  expect(await deactivateAccount(db.$client, staffToken, userId, 'Unauthorized attempt')).toBe(false)
  const results = await Promise.all([
    deactivateAccount(db.$client, adminToken, userId, 'First reason'),
    deactivateAccount(db.$client, adminToken, userId, 'Second reason'),
  ])

  expect(results.filter(Boolean)).toHaveLength(1)
  const events = await db.select().from(accountDeactivations).where(eq(accountDeactivations.userId, userId))
  expect(events).toHaveLength(1)
  expect(events[0]).toMatchObject({ actorId: adminId, reason: results[0] ? 'First reason' : 'Second reason' })
  expect(await db.select().from(userSessions).where(eq(userSessions.userId, userId)).get())
    .toMatchObject({ revokedAt: events[0]?.deactivatedAt })
  expect(await resolveSession(db, staffToken)).toBeNull()
  expect(await resolveSession(db, adminToken)).toMatchObject({ userId: adminId })
})

it('allows only an active Admin session with MFA to invite a non-Admin account', async () => {
  const { userId } = await createFixture('valid')
  const now = Date.now()
  const sessionId = crypto.randomUUID()
  const sessionToken = generateOpaqueToken()
  const input = {
    name: 'Synthetic invitee',
    username: `invitee-${userId}`,
    email: `invitee-${userId}@example.test`,
    phone: '0000000000',
    role: 'staff',
  }

  await db.update(users).set({
    activatedAt: now,
    passwordHash: 'synthetic inviter fixture',
  }).where(eq(users.id, userId))
  await db.insert(userSessions).values({
    id: sessionId,
    userId,
    tokenDigest: await digestOpaqueToken(sessionToken),
    createdAt: now,
    expiresAt: now + sessionLifetimeMs,
    mfaVerifiedAt: now,
  })

  expect(await inviteAccount(db.$client, sessionToken, input)).toBeNull()
  await db.update(users).set({ role: 'admin' }).where(eq(users.id, userId))
  await db.update(userSessions).set({ mfaVerifiedAt: null }).where(eq(userSessions.id, sessionId))
  expect(await inviteAccount(db.$client, sessionToken, input)).toBeNull()

  await db.update(userSessions).set({ mfaVerifiedAt: now }).where(eq(userSessions.id, sessionId))
  expect(await inviteAccount(db.$client, sessionToken, { ...input, role: 'admin' })).toBeNull()
  expect(await db.select().from(users).where(eq(users.username, input.username)).get())
    .toBeUndefined()

  const issued = await inviteAccount(db.$client, sessionToken, input)

  if (!issued) {
    throw new Error('Expected the verified Admin to issue an invitation')
  }

  expect(await db.select().from(users).where(eq(users.id, issued.userId)).get())
    .toMatchObject({ username: input.username, role: 'staff', activatedAt: null, passwordHash: null })
  const stored = await db.select().from(userInvitations)
    .where(eq(userInvitations.userId, issued.userId)).get()

  expect(stored?.tokenDigest).toBe(await digestOpaqueToken(issued.token))
  expect(stored?.expiresAt).toBe(issued.expiresAt)
  expect((stored?.expiresAt ?? 0) - (stored?.createdAt ?? 0)).toBe(24 * 60 * 60 * 1000)

  await db.update(userSessions).set({ mfaVerifiedAt: null }).where(eq(userSessions.id, sessionId))
  expect(await revokeAccountInvitation(db.$client, sessionToken, issued.userId)).toBe(false)
  expect(await replaceAccountInvitation(db.$client, sessionToken, issued.userId)).toBeNull()
  expect(await db.select().from(userInvitations).where(eq(userInvitations.userId, issued.userId)).get())
    .toMatchObject({ revokedAt: null })

  await db.update(userSessions).set({ mfaVerifiedAt: now }).where(eq(userSessions.id, sessionId))
  const replacement = await replaceAccountInvitation(db.$client, sessionToken, issued.userId)

  if (!replacement) {
    throw new Error('Expected a replacement invitation')
  }

  const password = 'synthetic invited password'
  expect(await redeemInvitation(db, issued.token, password)).toBe(false)
  expect(await revokeAccountInvitation(db.$client, sessionToken, issued.userId)).toBe(true)
  expect(await revokeAccountInvitation(db.$client, sessionToken, issued.userId)).toBe(false)
  expect(await redeemInvitation(db, replacement.token, password)).toBe(false)

  const reissued = await replaceAccountInvitation(db.$client, sessionToken, issued.userId)

  if (!reissued) {
    throw new Error('Expected to reissue the revoked invitation')
  }

  expect(await redeemInvitation(db, reissued.token, password)).toBe(true)
  expect(await replaceAccountInvitation(db.$client, sessionToken, issued.userId)).toBeNull()

  const config = {
    appOrigin: 'https://ssp.example.test',
    senderEmail: 'accounts@example.test',
    apiKey: 'synthetic-key',
  }
  const send = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ messageId: 'synthetic-acceptance' }, { status: 201 }))
    .mockRejectedValueOnce(new Error('Simulated network failure'))
  const email = `email-${userId}@example.test`
  const emailed = await issueInvitationEmail(db, sessionToken, {
    action: 'issue',
    account: { ...input, username: `email-${userId}`, email },
  }, config, send)

  if (!emailed) {
    throw new Error('Expected an invitation email outcome')
  }

  expect(emailed.emailStatus).toBe('accepted')
  expect(emailed).not.toHaveProperty('token')
  const requestBody = send.mock.calls[0]?.[1]?.body
  expect(typeof requestBody === 'string' ? JSON.parse(requestBody) : null)
    .toMatchObject({ to: [{ email }] })

  const receipt = await db.select({ messageId: invitationEmailAcceptances.providerMessageId })
    .from(invitationEmailAcceptances)
    .innerJoin(userInvitations, eq(userInvitations.id, invitationEmailAcceptances.invitationId))
    .where(eq(userInvitations.userId, emailed.userId)).get()
  expect(receipt?.messageId).toBe('synthetic-acceptance')

  const failed = await issueInvitationEmail(db, sessionToken, {
    action: 'replace', userId: emailed.userId,
  }, config, send)
  expect(failed?.emailStatus).toBe('acceptance-unconfirmed')
  expect(send).toHaveBeenCalledTimes(2)

  const currentReceipt = await db.select({ messageId: invitationEmailAcceptances.providerMessageId })
    .from(invitationEmailAcceptances)
    .innerJoin(userInvitations, eq(userInvitations.id, invitationEmailAcceptances.invitationId))
    .where(and(eq(userInvitations.userId, emailed.userId), isNull(userInvitations.revokedAt))).get()
  expect(currentReceipt).toBeUndefined()
  const delivery = await readInvitationEmailDelivery(db, 1, 'all')
  expect(delivery.attempts.map(attempt => attempt.status)).toEqual(expect.arrayContaining(['accepted', 'uncertain']))
  const uncertain = (await readInvitationEmailDelivery(db, 1, 'uncertain')).attempts
  expect(uncertain).toHaveLength(1)
  expect(uncertain[0]?.canAuthorize).toBe(1)
  expect(JSON.stringify(delivery)).not.toContain(email)
  expect(JSON.stringify(delivery)).not.toContain(emailed.userId)

  expect(await replaceAccountInvitation(db.$client, sessionToken, emailed.userId)).toBeNull()
  const attemptId = uncertain[0]?.id
  if (!attemptId) throw new Error('Expected uncertain invitation attempt')
  const authorization = { confirmedNotAccepted: true as const, reason: 'Brevo confirmed nonacceptance', providerEvidenceReference: 'synthetic-brevo-case' }
  expect(await authorizeInvitationEmailRetry(db, sessionId, attemptId, authorization)).toBe(true)
  expect(await authorizeInvitationEmailRetry(db, sessionId, attemptId, authorization)).toBe(false)
  const authorizedReplacement = await replaceAccountInvitation(db.$client, sessionToken, emailed.userId)
  expect(authorizedReplacement).not.toBeNull()
  expect((await readInvitationEmailDelivery(db, 1, 'uncertain')).attempts[0]?.retryAuthorized).toBe(1)

  await db.update(userSessions).set({ revokedAt: Date.now() }).where(eq(userSessions.id, sessionId))
  expect(await inviteAccount(db.$client, sessionToken, {
    ...input,
    username: `blocked-${userId}`,
    email: `blocked-${userId}@example.test`,
  })).toBeNull()
  expect(await issueInvitationEmail(db, sessionToken, {
    action: 'replace', userId: emailed.userId,
  }, config, send)).toBeNull()
  expect(send).toHaveBeenCalledTimes(2)
})

it('blocks uncertain password-reset retries until Admin records one Brevo reconciliation', async () => {
  const { userId, token } = await createFixture('valid')
  const email = `${userId}@example.test`
  expect(await redeemInvitation(db, token, 'synthetic initial password')).toBe(true)
  const deliver = vi.fn<(address: string, token: string) => Promise<string>>()
    .mockRejectedValueOnce(new Error('Synthetic provider timeout'))
    .mockResolvedValueOnce('synthetic-reset-retry-acceptance')

  expect(await requestPasswordReset(db, email, deliver)).toBe(passwordResetReply)
  expect(deliver).toHaveBeenCalledOnce()
  expect(await requestPasswordReset(db, email, deliver)).toBe(passwordResetReply)
  expect(deliver).toHaveBeenCalledOnce()
  const delivery = await readPasswordResetEmailDelivery(db, 1, 'uncertain')
  expect(delivery.attempts.length).toBeGreaterThan(0)
  const attempt = await db.$client.prepare(`SELECT id FROM password_reset_email_attempts
    WHERE user_id = ? ORDER BY requested_at DESC, id DESC LIMIT 1`).bind(userId).first<{ id: string }>()
  if (!attempt) throw new Error('Expected reset email attempt')
  expect(delivery.attempts.find(row => row.id === attempt.id))
    .toMatchObject({ status: 'uncertain', providerMessageId: null, canAuthorize: 1 })
  expect(JSON.stringify(delivery)).not.toContain(email)
  expect(JSON.stringify(delivery)).not.toContain(userId)

  const existingAdmin = await db.select({ id: users.id }).from(users).where(eq(users.role, 'admin')).get()
  if (!existingAdmin) throw new Error('Expected bootstrap Admin fixture')
  const adminId = existingAdmin.id
  const now = Date.now()
  const sessionId = crypto.randomUUID()
  await db.update(users).set({ activatedAt: now, passwordHash: 'synthetic fixture' })
    .where(eq(users.id, adminId))
  await db.insert(userSessions).values({
    id: sessionId, userId: adminId, tokenDigest: await digestOpaqueToken(generateOpaqueToken()),
    createdAt: now, expiresAt: now + sessionLifetimeMs, mfaVerifiedAt: now,
  })
  const authorization = { confirmedNotAccepted: true as const, reason: 'Brevo confirmed nonacceptance', providerEvidenceReference: 'synthetic-reset-case' }
  expect(await authorizePasswordResetEmailRetry(db, crypto.randomUUID(), attempt.id, authorization)).toBe(false)
  expect(await authorizePasswordResetEmailRetry(db, sessionId, attempt.id, authorization)).toBe(true)
  expect(await authorizePasswordResetEmailRetry(db, sessionId, attempt.id, authorization)).toBe(false)
  expect(await requestPasswordReset(db, email, deliver)).toBe(passwordResetReply)
  expect(deliver).toHaveBeenCalledTimes(2)
  const used = await db.$client.prepare(`SELECT used_at AS usedAt FROM password_reset_email_retry_authorizations
    WHERE attempt_id = ?`).bind(attempt.id).first<{ usedAt: number | null }>()
  expect(used?.usedAt).toEqual(expect.any(Number))
  const audit = await db.select().from(businessAuditEvents)
    .where(and(eq(businessAuditEvents.entityType, 'password_reset_email_attempt'), eq(businessAuditEvents.entityId, attempt.id)))
  expect(audit).toHaveLength(1)
  expect(audit[0]).toMatchObject({ action: 'authorize_manual_retry', actorId: adminId })
  expect((await readPasswordResetEmailDelivery(db, 1, 'accepted')).attempts
    .some(row => row.providerMessageId === 'synthetic-reset-retry-acceptance')).toBe(true)
}, 15_000)

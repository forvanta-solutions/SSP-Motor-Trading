import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { confirmSale } from '../../server/services/sales/confirm-sale'
import { assignSaleRepresentative } from '../../server/services/commissions/assign-sale-representative'
import { readSaleCommission } from '../../server/services/commissions/read-sale-commission'
import { decideInactiveEntitlement } from '../../server/services/commissions/decide-inactive-entitlement'
import { approveCommissionPayout } from '../../server/services/commissions/approve-commission-payout'
import { recordCommissionPayout } from '../../server/services/commissions/record-commission-payout'
import { decideCommissionPayout } from '../../server/services/commissions/decide-commission-payout'
import { authorizeCommissionRecovery } from '../../server/services/commissions/authorize-commission-recovery'
import { listRepresentativeCommissions } from '../../server/services/commissions/list-representative-commissions'
import { recordCommissionRecoveryRepayment } from '../../server/services/commissions/record-commission-recovery-repayment'
import { decideCommissionRecoveryRepayment } from '../../server/services/commissions/decide-commission-recovery-repayment'
import { listRepresentativeLeaderboard } from '../../server/services/commissions/list-representative-leaderboard'
import { readRepresentativeDashboard } from '../../server/services/dashboards/representative-own'
import { formatColomboDateInput } from '../../shared/time/colombo'
import { findHandoverAcknowledgementPreview } from '../../server/services/sales/find-handover-acknowledgement-preview'

it('captures the applicable commission policy at original sale confirmation', async ({ onTestFinished }) => {
  const emulator = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: 'export default { fetch() { return new Response("test") } }',
    d1Databases: ['DB'],
  }))
  onTestFinished(() => emulator.dispose())
  const binding = await emulator.getD1Database('DB')
  const directory = new URL('../../database/migrations/', import.meta.url)
  const files = (await readdir(directory)).filter(name => /^\d{4}_.+\.sql$/.test(name)).sort()
  for (const file of files) {
    const migration = await readFile(new URL(file, directory), 'utf8')
    const statements = migration.split('--> statement-breakpoint').map(statement => statement.trim()).filter(Boolean)
    await binding.batch(statements.map(statement => binding.prepare(statement)))
  }

  const now = Date.now()
  const db = drizzle(binding)
  await binding.batch([
    binding.prepare(`INSERT INTO users (id, name, username, email, phone, role, password_hash, activated_at)
      VALUES ('ceo', 'Synthetic CEO', 'policy-ceo', 'ceo@example.test', '0000000000', 'ceo', 'test', 1),
        ('rep', 'Synthetic Representative', 'policy-rep', 'rep@example.test', '0000000000', 'representative', 'test', 1)`),
    binding.prepare(`INSERT INTO user_sessions (id, user_id, token_digest, created_at, expires_at, mfa_verified_at)
      VALUES ('session', 'ceo', 'policy-synthetic-digest', ?, ?, ?)`)
      .bind(now, now + 8 * 60 * 60 * 1000, now),
    binding.prepare("INSERT INTO branches (id, name) VALUES ('branch', 'Synthetic branch')"),
    binding.prepare(`INSERT INTO customers (id, reference, name, phone, email, identity_type, identity_number, address)
      VALUES ('customer', 'CUS-000001', 'Synthetic customer', '+94771234099', 'customer@example.test',
        'passport', 'TEST-POLICY', 'Synthetic address')`),
    binding.prepare(`INSERT INTO customer_id_documents
      (id, customer_id, version, object_key, size_bytes, submitted_by, submitted_at)
      VALUES ('document', 'customer', 1, 'synthetic-policy-id.pdf', 100, 'ceo', ?)`)
      .bind(now),
    binding.prepare(`INSERT INTO vehicles (id, reference, branch_id, make, model, chassis, branch_arrived_at)
      VALUES ('vehicle', 'VEH-2026-000001', 'branch', 'Synthetic', 'Stock', 'TEST-POLICY-CHASSIS', ?)`)
      .bind(now),
    binding.prepare(`INSERT INTO vehicle_approved_prices
      (id, vehicle_id, vehicle_version, amount_minor, approved_by, approved_at, reason)
      VALUES ('price', 'vehicle', 1, 4000000000, 'ceo', ?, 'Synthetic price')`)
      .bind(now),
    binding.prepare(`INSERT INTO sales (id, reference, customer_id, vehicle_id, representative_id,
      approved_vehicle_price_id, selling_price_minor, down_payment_minor, final_settlement_source,
      created_by, created_by_role, created_at, expires_at)
      VALUES ('sale', 'SAL-2026-000001', 'customer', 'vehicle', 'rep', 'price', 4000000000,
        3500000000, 'customer', 'ceo', 'ceo', ?, ?)`)
      .bind(now, now + 24 * 60 * 60 * 1000),
    binding.prepare(`INSERT INTO vehicle_allocations (vehicle_id, owner_type, owner_id, acquired_at)
      VALUES ('vehicle', 'sale', 'sale', ?)`)
      .bind(now),
    binding.prepare(`INSERT INTO sale_agreements
      (id, sale_id, sale_version, upload_version, signed_at, object_key, size_bytes, submitted_by, submitted_at)
      VALUES ('agreement', 'sale', 1, 1, ?, 'synthetic-policy-agreement.pdf', 100, 'ceo', ?)`)
      .bind(now, now),
  ])
  expect(await confirmSale(db, 'session', 'sale', 1)).toBeNull()

  await binding.prepare(`INSERT INTO commission_policies
    (id, version, effective_date, brackets, created_by, created_at)
    VALUES ('policy-1', 1, '2020-01-01', ?, 'ceo', ?)`)
    .bind('[{"minPriceMinor":1,"maxPriceMinor":null,"ratePartsPerMillion":12500}]', now).run()
  expect(await confirmSale(db, 'session', 'sale', 1)).not.toBeNull()
  expect(await binding.prepare("SELECT commission_policy_id FROM sale_confirmations WHERE sale_id = 'sale'").first())
    .toEqual({ commission_policy_id: 'policy-1' })
  expect(await readSaleCommission(db, 'sale')).toMatchObject({
    representativeId: 'rep', policyVersion: 1, amountMinor: 50_000_000, status: 'estimated',
  })
  expect(await listRepresentativeLeaderboard(db, 1)).toEqual({ leaders: [], hasNextPage: false })
  expect(await readRepresentativeDashboard(db, 'rep', now)).toEqual({
    assignedSales: 1, completedHandovers: 0, correctedEarnedCommissionMinor: '0', leaderboardRank: null,
    handoverComparison: { currentPeriod: 0, previousPeriod: 0 },
  })
  expect(await listRepresentativeCommissions(db, 'rep', 1)).toMatchObject({
    commissions: [{ saleReference: 'SAL-2026-000001', amountMinor: 50_000_000, status: 'estimated' }],
    hasNextPage: false,
  })
  expect(await listRepresentativeCommissions(db, 'unassigned-representative', 1))
    .toEqual({ commissions: [], hasNextPage: false })

  await binding.prepare(`INSERT INTO commission_policies
    (id, version, effective_date, brackets, created_by, created_at)
    VALUES ('policy-2', 2, '2025-01-01', ?, 'ceo', ?)`)
    .bind('[{"minPriceMinor":1,"maxPriceMinor":null,"ratePartsPerMillion":50000}]', now).run()
  expect(await binding.prepare("SELECT commission_policy_id FROM sale_confirmations WHERE sale_id = 'sale'").first())
    .toEqual({ commission_policy_id: 'policy-1' })
  await binding.prepare(`INSERT INTO users (id, name, username, email, phone, role, password_hash, activated_at)
    VALUES ('rep-2', 'Second Representative', 'policy-rep-2', 'rep-2@example.test',
      '0000000000', 'representative', 'test', 1)`).run()
  const assignments = await Promise.all([
    assignSaleRepresentative(db, 'session', 'sale', {
      previousRepresentativeId: 'rep', representativeId: 'rep-2', reason: 'Synthetic reassignment',
    }),
    assignSaleRepresentative(db, 'session', 'sale', {
      previousRepresentativeId: 'rep', representativeId: 'rep-2', reason: 'Competing reassignment',
    }),
  ])
  expect(assignments.filter(Boolean)).toHaveLength(1)
  expect(await binding.prepare("SELECT representative_id FROM sales WHERE id = 'sale'").first())
    .toEqual({ representative_id: 'rep-2' })
  expect(await binding.prepare("SELECT COUNT(*) AS count FROM sale_representative_assignments WHERE sale_id = 'sale'").first())
    .toEqual({ count: 1 })
  expect(await binding.prepare("SELECT commission_policy_id FROM sale_confirmations WHERE sale_id = 'sale'").first())
    .toEqual({ commission_policy_id: 'policy-1' })
  expect(await readSaleCommission(db, 'sale')).toMatchObject({
    representativeId: 'rep-2', policyVersion: 1, amountMinor: 50_000_000, status: 'estimated',
  })
  expect(await listRepresentativeCommissions(db, 'rep', 1))
    .toEqual({ commissions: [], hasNextPage: false })
  expect((await listRepresentativeCommissions(db, 'rep-2', 1)).commissions).toHaveLength(1)

  // Simulate a confirmed legacy sale whose historical policy was not captured.
  await binding.prepare("UPDATE sale_confirmations SET commission_policy_id = NULL WHERE sale_id = 'sale'").run()
  expect(await assignSaleRepresentative(db, 'session', 'sale', {
    previousRepresentativeId: 'rep-2', representativeId: 'rep', reason: 'Synthetic historical assignment',
  })).toBe(true)
  expect(await binding.prepare("SELECT commission_policy_id FROM sale_confirmations WHERE sale_id = 'sale'").first())
    .toEqual({ commission_policy_id: 'policy-2' })

  expect(await decideInactiveEntitlement(db, 'session', 'sale', {
    decision: 'preserve', reason: 'Synthetic CEO decision',
  })).toBe(false)
  expect(await approveCommissionPayout(db, 'session', 'sale')).toBeNull()
  expect(await findHandoverAcknowledgementPreview(db, 'sale')).toBeNull()
  await binding.prepare(`INSERT INTO sale_handovers
    (id, sale_id, branch_id, version, collector_name, collector_id, collector_phone,
      collector_relationship, mileage, delivered_at, checklist, saved_by, saved_at)
    VALUES ('handover', 'sale', 'branch', 1, 'Synthetic collector', 'TEST-ID', '0000000000',
      '', 10, ?, '{}', 'ceo', ?)`)
    .bind(now, now).run()
  await binding.prepare(`INSERT INTO sale_handover_completions
    (handover_id, handover_version, reference, finalized_by, finalized_at)
    VALUES ('handover', 1, 'HND-2026-000001', 'ceo', ?)`)
    .bind(now).run()
  expect(await findHandoverAcknowledgementPreview(db, 'sale')).toMatchObject({
    reference: 'HND-2026-000001', branchName: 'Synthetic branch',
    invoice: { saleReference: 'SAL-2026-000001', customerName: 'Synthetic customer' },
  })
  await binding.prepare("UPDATE users SET disabled_at = ? WHERE id = 'rep'").bind(now).run()
  expect(await readSaleCommission(db, 'sale')).toMatchObject({ status: 'inactive_entitlement_pending' })
  expect(await decideInactiveEntitlement(db, 'session', 'sale', {
    decision: 'preserve', reason: 'Synthetic CEO decision',
  })).toBe(true)
  expect(await decideInactiveEntitlement(db, 'session', 'sale', {
    decision: 'reject', reason: 'Repeated decision',
  })).toBe(false)
  expect(await readSaleCommission(db, 'sale')).toMatchObject({ status: 'earned' })
  expect(await listRepresentativeLeaderboard(db, 1)).toEqual({
    leaders: [{ rank: 1, name: 'Synthetic Representative', amountMinor: '200000000' }],
    hasNextPage: false,
  })
  expect(await readRepresentativeDashboard(db, 'rep', now)).toEqual({
    assignedSales: 1, completedHandovers: 1, correctedEarnedCommissionMinor: '200000000', leaderboardRank: 1,
    handoverComparison: { currentPeriod: 1, previousPeriod: 0 },
  })
  expect((await readRepresentativeDashboard(db, 'rep-2', now)).correctedEarnedCommissionMinor).toBe('0')
  const approvals = await Promise.all([
    approveCommissionPayout(db, 'session', 'sale'),
    approveCommissionPayout(db, 'session', 'sale'),
  ])
  expect(approvals.filter(Boolean)).toEqual([{ amountMinor: 200_000_000 }])
  expect(await binding.prepare("SELECT representative_id, policy_id, approved_amount_minor FROM commission_payout_approvals WHERE sale_id = 'sale'").first())
    .toEqual({ representative_id: 'rep', policy_id: 'policy-2', approved_amount_minor: 200_000_000 })

  await binding.batch([
    binding.prepare(`INSERT INTO users (id, name, username, email, phone, role, password_hash, activated_at)
      VALUES ('manager', 'Synthetic Manager', 'policy-manager', 'manager@example.test',
        '0000000000', 'manager', 'test', 1)`),
    binding.prepare(`INSERT INTO user_sessions (id, user_id, token_digest, created_at, expires_at)
      VALUES ('manager-session', 'manager', 'manager-synthetic-digest', ?, ?)`)
      .bind(now, now + 8 * 60 * 60 * 1000),
  ])
  const payout = await recordCommissionPayout(db, 'manager-session', 'sale', {
    method: 'bank_transfer', paymentDate: formatColomboDateInput(now), transactionReference: 'SYNTHETIC-TRANSFER',
  }, 'synthetic-payout-evidence.pdf')
  expect(payout?.reference).toMatch(/^COM-\d{4}-\d{6}$/)
  expect(await recordCommissionPayout(db, 'manager-session', 'sale', {
    method: 'bank_transfer', paymentDate: formatColomboDateInput(now), transactionReference: 'REPLAY',
  }, 'synthetic-replay.pdf')).toBeNull()
  if (!payout) throw new Error('Expected a recorded commission payout')
  expect(await decideCommissionPayout(db, 'manager-session', 'sale', payout.id, {
    decision: 'verify', reason: 'Self verification should fail',
  })).toBe(false)
  expect(await decideCommissionPayout(db, 'session', 'sale', payout.id, {
    decision: 'reject', reason: 'Synthetic transfer evidence was invalid',
  })).toBe(true)
  expect(await binding.prepare('SELECT status FROM commission_payouts WHERE id = ?').bind(payout.id).first())
    .toEqual({ status: 'rejected' })
  const replacement = await recordCommissionPayout(db, 'manager-session', 'sale', {
    method: 'bank_transfer', paymentDate: formatColomboDateInput(now), transactionReference: 'CORRECTED-TRANSFER',
  }, 'synthetic-corrected-evidence.pdf')
  expect(replacement?.reference).not.toBe(payout.reference)
  if (!replacement) throw new Error('Expected a replacement payout after rejection')
  expect(await decideCommissionPayout(db, 'session', 'sale', payout.id, {
    decision: 'verify', reason: 'Rejected record must remain rejected',
  })).toBe(false)
  expect(await decideCommissionPayout(db, 'session', 'sale', replacement.id, {
    decision: 'verify', reason: 'Synthetic evidence reviewed',
  })).toBe(true)
  expect(await decideCommissionPayout(db, 'session', 'sale', replacement.id, {
    decision: 'reject', reason: 'Replay',
  })).toBe(false)
  expect(await binding.prepare('SELECT status, amount_minor FROM commission_payouts WHERE id = ?').bind(replacement.id).first())
    .toEqual({ status: 'verified', amount_minor: 200_000_000 })
  expect(await recordCommissionPayout(db, 'manager-session', 'sale', {
    method: 'bank_transfer', paymentDate: formatColomboDateInput(now), transactionReference: 'ANOTHER-TRANSFER',
  }, 'synthetic-duplicate-evidence.pdf')).toBeNull()
  expect(await authorizeCommissionRecovery(db, 'manager-session', 'sale', replacement.id, {
    amountMinor: 20_000_000, reason: 'Manager must not authorize recovery',
  }, 'synthetic-manager-recovery.pdf')).toBeNull()
  const recoveries = await Promise.all([
    authorizeCommissionRecovery(db, 'session', 'sale', replacement.id, {
      amountMinor: 120_000_000, reason: 'Synthetic CEO correction one',
    }, 'synthetic-recovery-one.pdf'),
    authorizeCommissionRecovery(db, 'session', 'sale', replacement.id, {
      amountMinor: 120_000_000, reason: 'Synthetic CEO correction two',
    }, 'synthetic-recovery-two.pdf'),
  ])
  expect(recoveries.filter(Boolean)).toHaveLength(1)
  expect(await authorizeCommissionRecovery(db, 'session', 'sale', replacement.id, {
    amountMinor: 80_000_000, reason: 'Synthetic remaining amount',
  }, 'synthetic-recovery-remaining.pdf')).not.toBeNull()
  expect(await authorizeCommissionRecovery(db, 'session', 'sale', replacement.id, {
    amountMinor: 1, reason: 'No recoverable amount remains',
  }, 'synthetic-recovery-excess.pdf')).toBeNull()
  expect(await binding.prepare('SELECT SUM(amount_minor) AS total FROM commission_recoveries WHERE payout_id = ?')
    .bind(replacement.id).first()).toEqual({ total: 200_000_000 })
  expect((await listRepresentativeCommissions(db, 'rep', 1)).commissions[0]).toMatchObject({
    payoutStatus: 'verified', recoveryAmountMinor: 200_000_000,
  })
  expect(await listRepresentativeLeaderboard(db, 1)).toEqual({
    leaders: [{ rank: 1, name: 'Synthetic Representative', amountMinor: '0' }],
    hasNextPage: false,
  })
  expect((await readRepresentativeDashboard(db, 'rep', now)).correctedEarnedCommissionMinor).toBe('0')
  const recovery = recoveries.find(item => item !== null)
  if (!recovery) throw new Error('Expected a CEO-authorized recovery')
  const repaymentInput = {
    amountMinor: 100_000_000, method: 'bank_transfer' as const,
    receivedDate: formatColomboDateInput(now), transactionReference: 'SYNTHETIC-REPAYMENT',
    chequeClearedDate: null,
  }
  expect(await recordCommissionRecoveryRepayment(db, 'manager-session', recovery.id,
    repaymentInput, 'synthetic-manager-repayment.pdf')).toBeNull()
  const competingRepayments = await Promise.all([
    recordCommissionRecoveryRepayment(db, 'session', recovery.id, repaymentInput, 'synthetic-repayment-one.pdf'),
    recordCommissionRecoveryRepayment(db, 'session', recovery.id, repaymentInput, 'synthetic-repayment-two.pdf'),
  ])
  expect(competingRepayments.filter(Boolean)).toHaveLength(1)
  const pendingRepayment = competingRepayments.find(item => item !== null)
  if (!pendingRepayment) throw new Error('Expected a pending repayment')
  expect(await decideCommissionRecoveryRepayment(db, 'manager-session', recovery.id, pendingRepayment.id, {
    decision: 'verify', reason: 'Manager cannot verify',
  })).toBe(false)
  expect(await decideCommissionRecoveryRepayment(db, 'session', recovery.id, pendingRepayment.id, {
    decision: 'reject', reason: 'Synthetic transfer was not received',
  })).toBe(true)
  const replacementRepayment = await recordCommissionRecoveryRepayment(db, 'session', recovery.id, {
    ...repaymentInput, amountMinor: 120_000_000, transactionReference: 'SYNTHETIC-CORRECTED-REPAYMENT',
  }, 'synthetic-corrected-repayment.pdf')
  if (!replacementRepayment) throw new Error('Expected a replacement repayment')
  expect(await decideCommissionRecoveryRepayment(db, 'session', recovery.id, replacementRepayment.id, {
    decision: 'verify', reason: 'Synthetic transfer confirmed',
  })).toBe(true)
  expect(await decideCommissionRecoveryRepayment(db, 'session', recovery.id, replacementRepayment.id, {
    decision: 'verify', reason: 'Replay',
  })).toBe(false)
  expect(await recordCommissionRecoveryRepayment(db, 'session', recovery.id, {
    ...repaymentInput, amountMinor: 1,
  }, 'synthetic-excess-repayment.pdf')).toBeNull()
  expect(await binding.prepare(`SELECT COALESCE(SUM(amount_minor), 0) AS total
    FROM commission_recovery_repayments WHERE recovery_id = ? AND status = 'verified'`)
    .bind(recovery.id).first()).toEqual({ total: 120_000_000 })
  expect((await listRepresentativeCommissions(db, 'rep', 1)).commissions[0]).toMatchObject({
    recoveryAmountMinor: 200_000_000, repaidMinor: 120_000_000,
  })
  const secondRecovery = await binding.prepare(`SELECT id FROM commission_recoveries
    WHERE payout_id = ? AND id <> ?`).bind(replacement.id, recovery.id).first<{ id: string }>()
  if (!secondRecovery) throw new Error('Expected a second recovery')
  const cheque = await recordCommissionRecoveryRepayment(db, 'session', secondRecovery.id, {
    amountMinor: 80_000_000, method: 'cheque', receivedDate: formatColomboDateInput(now),
    chequeClearedDate: formatColomboDateInput(now + 2 * 86_400_000), transactionReference: 'SYNTHETIC-CHEQUE',
  }, 'synthetic-cheque-repayment.pdf')
  if (!cheque) throw new Error('Expected a pending cheque repayment')
  expect(await decideCommissionRecoveryRepayment(db, 'session', secondRecovery.id, cheque.id, {
    decision: 'verify', reason: 'Cheque is not clear yet',
  })).toBe(false)
  expect(await decideCommissionRecoveryRepayment(db, 'session', secondRecovery.id, cheque.id, {
    decision: 'reject', reason: 'Cheque returned',
  })).toBe(true)
}, 45_000)

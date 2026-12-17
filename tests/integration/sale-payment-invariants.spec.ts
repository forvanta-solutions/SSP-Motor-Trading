import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { decideSalePayment } from '../../server/services/sales/decide-sale-payment'
import { recordSalePayment } from '../../server/services/sales/record-sale-payment'
import { createCashSalePaymentSchema } from '../../shared/validation/sale-payment'
import { formatColomboDateInput } from '../../shared/time/colombo'

// Guards the core money rules end to end against real D1: no overpayment, no self-verification,
// and concurrent verifications of the same payment cannot both succeed.
it('enforces sale payment limits, separation of duties and single verification', async ({ onTestFinished }) => {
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
  const expires = now + 8 * 60 * 60 * 1000
  await binding.batch([
    binding.prepare(`INSERT INTO users (id, name, username, email, phone, role, password_hash, activated_at) VALUES
      ('manager-a', 'Manager A', 'manager-a', 'a@example.test', '1', 'manager', 'test', 1),
      ('manager-b', 'Manager B', 'manager-b', 'b@example.test', '2', 'manager', 'test', 1),
      ('ceo', 'CEO', 'ceo', 'ceo@example.test', '3', 'ceo', 'test', 1),
      ('staff', 'Staff', 'staff', 'staff@example.test', '4', 'staff', 'test', 1)`),
    binding.prepare(`INSERT INTO user_sessions (id, user_id, token_digest, created_at, expires_at, mfa_verified_at) VALUES
      ('session-a', 'manager-a', 'digest-a', ?1, ?2, NULL),
      ('session-b', 'manager-b', 'digest-b', ?1, ?2, NULL),
      ('session-ceo', 'ceo', 'digest-ceo', ?1, ?2, ?1),
      ('session-staff', 'staff', 'digest-staff', ?1, ?2, NULL)`).bind(now, expires),
    binding.prepare("INSERT INTO branches (id, name) VALUES ('branch', 'Synthetic branch')"),
    binding.prepare(`INSERT INTO customers (id, reference, name, phone, email, identity_type, identity_number)
      VALUES ('customer', 'CUS-000001', 'Synthetic customer', '+94771234099', 'customer@example.test', 'passport', 'TEST-PAY')`),
    binding.prepare(`INSERT INTO vehicles (id, reference, branch_id, make, model, branch_arrived_at)
      VALUES ('vehicle', 'VEH-2026-000001', 'branch', 'Synthetic', 'Stock', 5)`),
    binding.prepare(`INSERT INTO vehicle_approved_prices (id, vehicle_id, vehicle_version, amount_minor, approved_by, approved_at, reason)
      VALUES ('price', 'vehicle', 1, 4000000000, 'ceo', 1, 'Synthetic price')`),
    binding.prepare(`INSERT INTO sales (id, reference, customer_id, vehicle_id, approved_vehicle_price_id,
      selling_price_minor, down_payment_minor, final_settlement_source, created_by, created_by_role, created_at, expires_at)
      VALUES ('sale', 'SAL-2026-000001', 'customer', 'vehicle', 'price', 4000000000, 3500000000, 'customer', 'manager-a', 'manager', 10, 86400010)`),
    binding.prepare(`INSERT INTO vehicle_allocations (vehicle_id, owner_type, owner_id, acquired_at)
      VALUES ('vehicle', 'sale', 'sale', 10)`),
    binding.prepare(`INSERT INTO sale_confirmations (sale_id, confirmed_by, confirmed_at)
      VALUES ('sale', 'ceo', 20)`),
  ])

  const db = drizzle(binding)
  const today = formatColomboDateInput(now)
  const payment = (stage: 'down_payment' | 'final_balance', amount: string) => createCashSalePaymentSchema(now).parse({
    submissionId: crypto.randomUUID(), stage, payer: 'customer', method: 'cash', amount, paymentDate: today,
  })
  const verify = { decision: 'verify' as const, reason: 'Cash counted' }

  // Staff cannot record payments, and nobody can record more than a stage requires.
  expect(await recordSalePayment(db, 'session-staff', 'sale', payment('down_payment', '1000'))).toBeNull()
  expect(await recordSalePayment(db, 'session-a', 'sale', payment('down_payment', '35000000.01'))).toBeNull()
  expect(await recordSalePayment(db, 'session-a', 'sale', payment('final_balance', '5000000.01'))).toBeNull()

  const down = await recordSalePayment(db, 'session-a', 'sale', payment('down_payment', '35000000'))
  expect(down?.status).toBe('pending')

  // A pending payment already uses the stage limit, so a duplicate cannot be recorded alongside it.
  expect(await recordSalePayment(db, 'session-a', 'sale', payment('down_payment', '1'))).toBeNull()

  // The Manager who recorded a payment cannot verify it; another Manager can, exactly once.
  expect(await decideSalePayment(db, 'session-a', 'sale', down!.id, verify)).toBeNull()
  const verified = await decideSalePayment(db, 'session-b', 'sale', down!.id, verify)
  expect(verified).toMatchObject({ status: 'verified', receiptReference: down!.reference.replace(/^PAY/, 'REC') })
  expect(await decideSalePayment(db, 'session-ceo', 'sale', down!.id, verify)).toBeNull()

  // Two reviewers racing to verify the same final payment: only one decision is stored.
  const final = await recordSalePayment(db, 'session-a', 'sale', payment('final_balance', '5000000'))
  const race = await Promise.all([
    decideSalePayment(db, 'session-b', 'sale', final!.id, verify),
    decideSalePayment(db, 'session-ceo', 'sale', final!.id, verify),
  ])
  expect(race.filter(Boolean)).toHaveLength(1)
  expect(await binding.prepare('SELECT COUNT(*) AS decisions FROM sale_payment_decisions WHERE payment_id = ?')
    .bind(final!.id).first()).toEqual({ decisions: 1 })

  // The sale is now fully paid, so any further payment is rejected.
  expect(await recordSalePayment(db, 'session-a', 'sale', payment('final_balance', '1'))).toBeNull()
  expect(await binding.prepare(`SELECT SUM(amount_minor) AS total FROM sale_payments
    WHERE sale_id = 'sale' AND status = 'verified'`).first()).toEqual({ total: 4000000000 })
}, 30_000)

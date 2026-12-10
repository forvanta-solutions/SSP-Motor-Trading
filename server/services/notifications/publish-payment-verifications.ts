import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function publishPaymentVerificationNotifications(db: Database, now = Date.now()) {
  const binding = db.$client
  const cutoff = now - 90 * 24 * 60 * 60 * 1000
  const [sale, customerImport] = await binding.batch([
    binding.prepare(`
      INSERT INTO notifications (id, recipient_id, event_type, event_key, record_id, created_at)
      SELECT lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2)
        || '-8' || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))),
        recipient.id, 'sale_payment_verification_requested', payment.id, payment.id, payment.recorded_at
      FROM sale_payments AS payment
      JOIN users AS recipient ON recipient.role IN ('ceo', 'manager')
        AND recipient.activated_at IS NOT NULL AND recipient.disabled_at IS NULL
      WHERE payment.status = 'pending' AND payment.recorded_at BETWEEN ? AND ?
      ON CONFLICT (recipient_id, event_type, event_key) DO NOTHING
    `).bind(cutoff, now),
    binding.prepare(`
      INSERT INTO notifications (id, recipient_id, event_type, event_key, record_id, created_at)
      SELECT lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2)
        || '-8' || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))),
        recipient.id, 'import_payment_verification_requested', payment.id, payment.id, payment.recorded_at
      FROM import_payments AS payment
      JOIN users AS recipient ON recipient.role IN ('ceo', 'manager')
        AND recipient.activated_at IS NOT NULL AND recipient.disabled_at IS NULL
      WHERE payment.status = 'pending' AND payment.recorded_at BETWEEN ? AND ?
      ON CONFLICT (recipient_id, event_type, event_key) DO NOTHING
    `).bind(cutoff, now),
  ])
  return { sale: sale.meta.changes, customerImport: customerImport.meta.changes }
}

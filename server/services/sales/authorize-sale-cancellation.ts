import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function authorizeSaleCancellation(db: Database, sessionId: string, saleId: string, reason: string) {
  const auditId = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client
  const [authorized] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'sale', sales.id, 'authorize_confirmed_cancellation', actor.id, ?, ?
      FROM sales
      JOIN sale_confirmations AS confirmation ON confirmation.sale_id = sales.id
      JOIN vehicle_allocations AS allocation ON allocation.vehicle_id = sales.vehicle_id
        AND allocation.owner_type = 'sale' AND allocation.owner_id = sales.id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE sales.id = ? AND sales.status = 'draft'
        AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations WHERE sale_id = sales.id)
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
    `).bind(auditId, now, reason, sessionId, saleId, now, now),
    binding.prepare(`
      INSERT INTO sale_cancellation_authorizations (sale_id, reason, authorized_by, authorized_at)
      SELECT entity_id, reason, actor_id, occurred_at FROM business_audit_events WHERE id = ?
    `).bind(auditId),
  ])

  return authorized.meta.changes === 1 ? { saleId, status: 'cancellation_pending' as const } : null
}

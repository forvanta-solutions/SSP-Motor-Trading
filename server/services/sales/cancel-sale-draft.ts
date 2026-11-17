import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function cancelSaleDraft(db: Database, sessionId: string, saleId: string, reason: string) {
  const now = Date.now()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'sale', sales.id, 'cancel_draft', users.id, ?, ?
      FROM sales
      JOIN vehicle_allocations ON vehicle_allocations.vehicle_id = sales.vehicle_id
        AND vehicle_allocations.owner_type = 'sale' AND vehicle_allocations.owner_id = sales.id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE sales.id = ? AND sales.status = 'draft' AND (sales.expires_at IS NULL OR sales.expires_at > ?)
        AND NOT EXISTS (SELECT 1 FROM sale_confirmations WHERE sale_id = sales.id)
        AND NOT EXISTS (SELECT 1 FROM sale_import_payment_transfers WHERE sale_id = sales.id)
        AND users.role IN ('ceo', 'manager')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(auditId, now, reason, sessionId, saleId, now, now, now),
    binding.prepare(`
      UPDATE sales SET status = 'cancelled'
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(auditId),
    binding.prepare(`
      UPDATE vehicle_allocations SET owner_type = 'customer-import', owner_id = (
        SELECT import_id FROM sales WHERE id = ?
      )
      WHERE owner_type = 'sale' AND (vehicle_id, owner_id) IN (
        SELECT vehicle_id, id FROM sales WHERE id = ? AND import_id IS NOT NULL
          AND EXISTS (SELECT 1 FROM business_audit_events WHERE id = ?)
      )
    `).bind(saleId, saleId, auditId),
    binding.prepare(`
      UPDATE vehicle_imports SET version = version + 1
      WHERE id = (SELECT import_id FROM sales WHERE id = ?)
        AND EXISTS (SELECT 1 FROM business_audit_events WHERE id = ?)
    `).bind(saleId, auditId),
    binding.prepare(`
      DELETE FROM vehicle_allocations
      WHERE owner_type = 'sale' AND (vehicle_id, owner_id) IN (
        SELECT sales.vehicle_id, sales.id FROM sales
        JOIN business_audit_events ON business_audit_events.entity_id = sales.id
        WHERE business_audit_events.id = ? AND sales.import_id IS NULL
      )
    `).bind(auditId),
  ])

  return recorded.meta.changes === 1 ? { id: saleId, status: 'cancelled' as const } : null
}

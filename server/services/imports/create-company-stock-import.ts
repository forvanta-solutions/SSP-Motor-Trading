import type { drizzle } from 'drizzle-orm/d1'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>

export async function createCompanyStockImport(db: Database, sessionId: string, vehicleRequirements: string) {
  const reference = await allocateReference(db, 'IMP')
  const id = crypto.randomUUID()
  const now = Date.now()

  const binding = db.$client

  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO vehicle_imports (id, reference, type, status, vehicle_requirements, created_by, created_at)
      SELECT ?, ?, 'company_stock', 'draft', ?, users.id, ?
      FROM user_sessions
      JOIN users ON users.id = user_sessions.user_id
      WHERE user_sessions.id = ?
        AND users.role IN ('ceo', 'staff')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(id, reference, vehicleRequirements, now, sessionId, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'import', id, 'create', created_by, created_at
      FROM vehicle_imports WHERE id = ?
    `).bind(crypto.randomUUID(), id),
  ])

  return created.meta.changes === 1 ? { id, reference } : null
}

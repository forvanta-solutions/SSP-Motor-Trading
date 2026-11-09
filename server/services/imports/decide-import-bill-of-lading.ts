import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { decideImportBillOfLadingSchema } from '../../../shared/validation/vehicle-import'

type Database = ReturnType<typeof drizzle>
type BillOfLadingDecision = z.output<typeof decideImportBillOfLadingSchema>

export async function decideImportBillOfLading(db: Database, sessionId: string, importId: string, input: BillOfLadingDecision) {
  const decidedAt = Date.parse(`${input.decisionDate}T00:00:00+05:30`)
  const now = Date.now()
  if (!Number.isFinite(decidedAt) || decidedAt > now) return null

  const binding = db.$client
  const decisionId = crypto.randomUUID()
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO import_bill_of_lading_decisions (
        id, import_id, import_version, decision, decided_at, recorded_at, decided_by, notes
      )
      SELECT ?, vehicle_imports.id, vehicle_imports.version, ?, ?, ?, users.id, ?
      FROM vehicle_imports
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicle_imports.id = ?
        AND vehicle_imports.status = 'purchased' AND vehicle_imports.version = ? AND vehicle_imports.held_at IS NULL
        AND vehicle_imports.cancelled_at IS NULL
        AND vehicle_imports.bill_of_lading_approved_at IS NULL AND vehicle_imports.purchased_at <= ?
        AND users.role = 'ceo' AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.mfa_verified_at IS NOT NULL AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(decisionId, input.decision, decidedAt, now, input.notes ?? null, sessionId,
      importId, input.version, decidedAt, now, now),
    binding.prepare(`
      UPDATE vehicle_imports SET bill_of_lading_approved_at = ?, version = version + 1
      WHERE id = ? AND EXISTS (SELECT 1 FROM import_bill_of_lading_decisions WHERE id = ?)
    `).bind(input.decision === 'approve' ? decidedAt : null, importId, decisionId),
  ])

  return recorded.meta.changes === 1
    ? { id: importId, decision: input.decision, decidedAt, version: input.version + 1 }
    : null
}

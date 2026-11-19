import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function rejectSalePriceRevision(db: Database, sessionId: string, saleId: string, requestId: string, reason: string) {
  const id = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO sale_price_revision_decisions (id, request_id, decision, reason, decided_by, decided_at)
      SELECT ?, request.id, 'reject', ?, actor.id, ?
      FROM sale_price_revision_requests AS request
      JOIN sale_invoice_versions AS base ON base.id = request.base_invoice_version_id
      JOIN sale_invoices AS invoice ON invoice.id = base.invoice_id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE invoice.sale_id = ? AND request.id = ?
        AND NOT EXISTS (SELECT 1 FROM sale_price_revision_decisions WHERE request_id = request.id)
        AND NOT EXISTS (SELECT 1 FROM sale_invoice_versions WHERE invoice_id = invoice.id AND version > base.version)
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
    `).bind(id, reason, now, sessionId, saleId, requestId, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT id, 'sale', ?, 'reject_price_revision', decided_by, decided_at, reason
      FROM sale_price_revision_decisions WHERE id = ?
    `).bind(saleId, id),
  ])

  return recorded.meta.changes === 1 ? { requestId, decision: 'reject' as const } : null
}

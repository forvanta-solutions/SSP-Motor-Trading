import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

interface EvidenceUpload {
  id: string
  saleId: string
  requestId: string
  objectKey: string
  sizeBytes: number
}

export async function recordPriceRevisionEvidence(db: Database, sessionId: string, upload: EvidenceUpload) {
  const now = Date.now()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO sale_price_revision_evidence (id, request_id, object_key, size_bytes, submitted_by, submitted_at)
      SELECT ?, request.id, ?, ?, actor.id, ?
      FROM sale_price_revision_requests AS request
      JOIN sale_invoice_versions AS base ON base.id = request.base_invoice_version_id
      JOIN sale_invoices AS invoice ON invoice.id = base.invoice_id
      JOIN sales ON sales.id = invoice.sale_id
      JOIN sale_confirmations AS confirmation ON confirmation.sale_id = sales.id
      JOIN vehicle_allocations AS allocation ON allocation.vehicle_id = sales.vehicle_id
        AND allocation.owner_type = 'sale' AND allocation.owner_id = sales.id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE sales.id = ? AND request.id = ? AND sales.status = 'draft'
        AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations WHERE sale_id = sales.id)
        AND NOT EXISTS (SELECT 1 FROM sale_price_revision_decisions WHERE request_id = request.id)
        AND NOT EXISTS (SELECT 1 FROM sale_invoice_versions WHERE invoice_id = invoice.id AND version > base.version)
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
    `).bind(upload.id, upload.objectKey, upload.sizeBytes, now, sessionId, upload.saleId, upload.requestId, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT evidence.id, 'sale', ?, 'submit_price_revision_evidence', evidence.submitted_by, evidence.submitted_at
      FROM sale_price_revision_evidence AS evidence WHERE evidence.id = ?
    `).bind(upload.saleId, upload.id),
  ])

  return recorded.meta.changes === 1 ? { id: upload.id, requestId: upload.requestId, submittedAt: now } : null
}

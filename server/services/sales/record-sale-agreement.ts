import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

interface AgreementUpload {
  id: string
  saleId: string
  saleVersion: number
  previousUploadVersion: number
  signedAt: number
  finalBalanceDueDate: string
  objectKey: string
  sizeBytes: number
}

export async function recordSaleAgreement(db: Database, sessionId: string, upload: AgreementUpload) {
  const now = Date.now()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO sale_agreements (id, sale_id, sale_version, upload_version, object_key, size_bytes, signed_at, final_balance_due_date, submitted_by, submitted_at)
      SELECT ?, sales.id, sales.version, ?, ?, ?, ?, ?, users.id, ?
      FROM sales
      JOIN customers ON customers.id = sales.customer_id AND customers.archived_at IS NULL
      JOIN vehicle_allocations ON vehicle_allocations.vehicle_id = sales.vehicle_id
        AND vehicle_allocations.owner_type = 'sale' AND vehicle_allocations.owner_id = sales.id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE sales.id = ? AND sales.version = ? AND sales.status = 'draft'
        AND NOT EXISTS (SELECT 1 FROM sale_confirmations WHERE sale_id = sales.id)
        AND (sales.expires_at IS NULL OR sales.expires_at > ?) AND ? <= ?
        AND COALESCE((SELECT MAX(upload_version) FROM sale_agreements WHERE sale_id = sales.id), 0) = ?
        AND users.role IN ('ceo', 'manager')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(upload.id, upload.previousUploadVersion + 1, upload.objectKey, upload.sizeBytes, upload.signedAt, upload.finalBalanceDueDate,
      now, sessionId, upload.saleId, upload.saleVersion, now, upload.signedAt, now, upload.previousUploadVersion, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version)
      SELECT id, 'sale', sale_id, 'submit_signed_sale_agreement', submitted_by, submitted_at, sale_version
      FROM sale_agreements WHERE id = ?
      ON CONFLICT (id) DO NOTHING
    `).bind(upload.id),
  ])

  return recorded.meta.changes === 1 ? { uploadVersion: upload.previousUploadVersion + 1, signedAt: upload.signedAt, finalBalanceDueDate: upload.finalBalanceDueDate } : null
}

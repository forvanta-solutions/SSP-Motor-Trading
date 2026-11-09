import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

interface AgreementUpload {
  id: string
  importId: string
  version: number
  objectKey: string
  sizeBytes: number
}

export async function recordCustomerImportAgreement(db: Database, sessionId: string, upload: AgreementUpload) {
  const now = Date.now()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO customer_import_agreements (
        id, import_id, import_version, object_key, size_bytes, submitted_by, submitted_at
      )
      SELECT ?, vehicle_imports.id, vehicle_imports.version + 1, ?, ?, users.id, ?
      FROM vehicle_imports
      JOIN customer_import_terms ON customer_import_terms.import_id = vehicle_imports.id
      JOIN customers ON customers.id = customer_import_terms.customer_id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicle_imports.id = ? AND vehicle_imports.type = 'customer_specific'
        AND vehicle_imports.status = 'draft' AND vehicle_imports.version = ?
        AND vehicle_imports.cancelled_at IS NULL
        AND customers.archived_at IS NULL
        AND users.role = 'ceo' AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.mfa_verified_at IS NOT NULL AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(upload.id, upload.objectKey, upload.sizeBytes, now, sessionId, upload.importId, upload.version, now, now),
    binding.prepare(`
      UPDATE vehicle_imports SET version = version + 1
      WHERE id = (SELECT import_id FROM customer_import_agreements WHERE id = ?) AND version = ?
    `).bind(upload.id, upload.version),
    binding.prepare(`
      INSERT INTO business_audit_events (
        id, entity_type, entity_id, action, actor_id, occurred_at, previous_version, resulting_version
      )
      SELECT ?, 'import', import_id, 'submit_signed_import_agreement', submitted_by, submitted_at,
        import_version - 1, import_version
      FROM customer_import_agreements WHERE id = ?
      ON CONFLICT (id) DO NOTHING
    `).bind(upload.id, upload.id),
  ])

  return recorded.meta.changes === 1
    ? { submitted: true, version: upload.version + 1 }
    : null
}

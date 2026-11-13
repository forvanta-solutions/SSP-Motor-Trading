import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function captureQuotationDocument(db: Database, sessionId: string, quotationId: string, revision: number) {
  const id = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client
  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO quotation_document_snapshots (id, revision_id, payload, captured_by, captured_at)
      SELECT ?, offer.id, json_object(
        'schemaVersion', 1,
        'reference', quotations.reference, 'revision', offer.revision, 'type', quotations.type,
        'customerReference', customers.reference, 'customerName', customers.name,
        'vehicleReference', vehicles.reference, 'make', vehicles.make, 'model', vehicles.model,
        'grade', vehicles.grade, 'manufactureYear', vehicles.manufacture_year, 'exteriorColor', vehicles.exterior_color,
        'bodyType', vehicles.body_type, 'fuelType', vehicles.fuel_type, 'transmission', vehicles.transmission,
        'engineCapacityCc', vehicles.engine_capacity_cc, 'vehicleRequirements', offer.vehicle_requirements,
        'priceBasis', offer.price_basis, 'quotedPriceMinor', offer.quoted_price_minor,
        'advanceMinor', offer.advance_minor, 'downPaymentMinor', offer.down_payment_minor,
        'finalBalanceMinor', offer.quoted_price_minor - offer.advance_minor - offer.down_payment_minor,
        'downPaymentTiming', offer.down_payment_timing, 'finalSettlementSource', offer.final_settlement_source,
        'expiresAt', offer.expires_at, 'warranty', offer.warranty,
        'deliveryEstimate', offer.delivery_estimate, 'terms', offer.terms
      ), users.id, ?
      FROM quotation_revisions AS offer
      JOIN quotations ON quotations.id = offer.quotation_id
      JOIN customers ON customers.id = quotations.customer_id
      JOIN quotation_decisions ON quotation_decisions.revision_id = offer.id AND quotation_decisions.decision = 'approve'
      LEFT JOIN vehicles ON vehicles.id = offer.vehicle_id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE quotations.id = ? AND offer.revision = ? AND offer.expires_at > ?
        AND offer.cancelled_at IS NULL
        AND customers.archived_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM quotation_revisions WHERE quotation_id = quotations.id AND revision > offer.revision)
        AND NOT EXISTS (SELECT 1 FROM quotation_document_snapshots WHERE revision_id = offer.id)
        AND users.role IN ('ceo', 'manager')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(id, now, sessionId, quotationId, revision, now, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version)
      SELECT id, 'quotation', ?, 'capture_document_snapshot', captured_by, captured_at, ?
      FROM quotation_document_snapshots WHERE id = ?
    `).bind(quotationId, revision, id),
  ])

  return created.meta.changes === 1 ? { id, revision, capturedAt: now } : null
}

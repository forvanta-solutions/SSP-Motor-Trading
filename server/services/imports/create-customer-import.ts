import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { createCustomerImportSchema } from '../../../shared/validation/vehicle-import'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>
type DraftInput = z.output<typeof createCustomerImportSchema>

export async function createCustomerImport(
  db: Database, sessionId: string, input: DraftInput, sourceEnquiryId?: string,
) {
  const reference = await allocateReference(db, 'IMP')
  const id = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client
  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO vehicle_imports (id, reference, type, status, vehicle_requirements, created_by, created_at)
      SELECT ?, ?, 'customer_specific', 'draft', ?, users.id, ?
      FROM user_sessions
      JOIN users ON users.id = user_sessions.user_id
      JOIN customers ON customers.id = ? AND customers.archived_at IS NULL
      WHERE user_sessions.id = ?
        AND users.role IN ('ceo', 'staff')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
        AND (? IS NULL OR EXISTS (
          SELECT 1 FROM public_import_requests AS request
          JOIN enquiries AS enquiry ON enquiry.id = request.enquiry_id
          WHERE request.enquiry_id = ? AND enquiry.customer_id = ?
            AND NOT EXISTS (SELECT 1 FROM public_import_request_conversions AS conversion
              WHERE conversion.enquiry_id = request.enquiry_id)
        ))
    `).bind(id, reference, input.vehicleRequirements, now, input.customerId, sessionId, now, now,
      sourceEnquiryId ?? null, sourceEnquiryId ?? null, input.customerId),
    binding.prepare(`
      INSERT INTO customer_import_terms (
        import_id, customer_id, price_basis, selling_price_minor, advance_minor, down_payment_minor,
        down_payment_timing, final_settlement_source
      )
      SELECT id, ?, ?, ?, ?, ?, ?, ? FROM vehicle_imports WHERE id = ?
    `).bind(input.customerId, input.priceBasis, input.sellingPriceMinor, input.advanceMinor,
      input.downPaymentMinor, input.downPaymentTiming, input.finalSettlementSource, id),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'import', id, 'create', created_by, created_at FROM vehicle_imports WHERE id = ?
    `).bind(crypto.randomUUID(), id),
    ...(sourceEnquiryId ? [
      binding.prepare(`
        INSERT INTO public_import_request_conversions (enquiry_id, import_id, converted_by, converted_at)
        SELECT ?, id, created_by, created_at FROM vehicle_imports WHERE id = ?
      `).bind(sourceEnquiryId, id),
      binding.prepare(`
        INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
        SELECT ?, 'enquiry', enquiry_id, 'convert_to_import', converted_by, converted_at
        FROM public_import_request_conversions WHERE enquiry_id = ? AND import_id = ?
      `).bind(crypto.randomUUID(), sourceEnquiryId, id),
    ] : []),
  ])

  return created.meta.changes === 1 ? { id, reference } : null
}

import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

interface PriceProposalDecision {
  version: number
  decision: 'approved' | 'rejected'
  reason: string
}

export async function decideVehiclePriceProposal(
  db: Database,
  sessionId: string,
  vehicleId: string,
  proposalId: string,
  input: PriceProposalDecision,
) {
  const auditId = crypto.randomUUID()
  const priceId = input.decision === 'approved' ? crypto.randomUUID() : null
  const now = Date.now()
  const binding = db.$client
  const action = priceId ? 'approve_price_proposal' : 'reject_price_proposal'

  // A decision that fails the guard creates no audit row, so none of the later writes run.
  const claim = binding.prepare(`
    INSERT INTO business_audit_events
      (id, entity_type, entity_id, action, actor_id, occurred_at, reason, previous_version, resulting_version)
    SELECT ?, 'vehicle_price_proposal', proposal.id, ?, users.id, ?, ?, vehicles.version,
      vehicles.version + ?
    FROM vehicle_price_proposals AS proposal
    JOIN vehicles ON vehicles.id = proposal.vehicle_id
    JOIN user_sessions ON user_sessions.id = ?
    JOIN users ON users.id = user_sessions.user_id
    WHERE proposal.id = ? AND vehicles.id = ? AND proposal.status = 'pending'
      AND vehicles.version = ?
      AND (? IS NULL OR vehicles.version = proposal.vehicle_version)
      AND users.role = 'ceo' AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
      AND user_sessions.mfa_verified_at IS NOT NULL AND user_sessions.revoked_at IS NULL
      AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
  `).bind(auditId, action, now, input.reason, priceId ? 1 : 0, sessionId,
    proposalId, vehicleId, input.version, priceId, now, now)

  const approvalWrites = priceId ? [
    binding.prepare(`
      INSERT INTO vehicle_approved_prices
        (id, vehicle_id, vehicle_version, amount_minor, approved_by, approved_at, reason)
      SELECT ?, proposal.vehicle_id, audit.resulting_version, proposal.amount_minor,
        audit.actor_id, audit.occurred_at, audit.reason
      FROM business_audit_events AS audit
      JOIN vehicle_price_proposals AS proposal ON proposal.id = audit.entity_id
      WHERE audit.id = ?
    `).bind(priceId, auditId),
    binding.prepare(`
      UPDATE vehicles SET version = version + 1
      WHERE id = (SELECT vehicle_id FROM vehicle_approved_prices WHERE id = ?)
    `).bind(priceId),
  ] : []

  const [recorded] = await binding.batch([
    claim,
    ...approvalWrites,
    binding.prepare(`
      UPDATE vehicle_price_proposals
      SET status = ?, approved_price_id = ?,
        (decided_by, decided_at, decision_reason) = (
          SELECT actor_id, occurred_at, reason FROM business_audit_events WHERE id = ?
        )
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(input.decision, priceId, auditId, auditId),
  ])

  return recorded.meta.changes === 1 ? { proposalId, status: input.decision, approvedPriceId: priceId } : null
}

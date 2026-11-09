import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function recordBranchArrival(
  db: Database,
  actorId: string,
  vehicleId: string,
  version: number,
  arrivedAt: number,
) {
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [, updated] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events
        (id, entity_type, entity_id, action, actor_id, occurred_at, previous_version, resulting_version)
      SELECT ?, 'vehicle', id, 'record_branch_arrival', ?, ?, version, version + 1
      FROM vehicles
      WHERE id = ? AND version = ? AND branch_arrived_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM vehicle_imports
          WHERE vehicle_id = vehicles.id AND (held_at IS NOT NULL OR cancelled_at IS NOT NULL)
        )
        AND (
          NOT EXISTS (SELECT 1 FROM vehicle_imports WHERE vehicle_id = vehicles.id)
          OR customs_cleared_at <= ?
        )
    `).bind(auditId, actorId, Date.now(), vehicleId, version, arrivedAt),
    binding.prepare(`
      UPDATE vehicles SET branch_arrived_at = ?, version = version + 1
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(arrivedAt, auditId),
  ])

  return updated.meta.changes === 1
}

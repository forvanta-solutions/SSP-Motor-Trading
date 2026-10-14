import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { vehicleIdentitySchema } from '../../../shared/validation/vehicle-identity'

type Database = ReturnType<typeof drizzle>
type VehicleIdentity = z.output<typeof vehicleIdentitySchema>

/** The caller must authorize the edit and validate the identity and expected version. */
export async function editVehicle(db: Database, actorId: string, id: string, expectedVersion: number, identity: VehicleIdentity) {
  const eventId = crypto.randomUUID()
  const binding = db.$client

  // Only an edit against the current version can claim an audit event and change the row.
  const [, updated] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events
        (id, entity_type, entity_id, action, actor_id, occurred_at, previous_version, resulting_version)
      SELECT ?, 'vehicle', id, 'edit_identity', ?, ?, version, version + 1
      FROM vehicles
      WHERE id = ? AND version = ?
    `).bind(eventId, actorId, Date.now(), id, expectedVersion),
    binding.prepare(`
      UPDATE vehicles
      SET branch_id = ?, make = ?, model = ?, grade = ?, chassis = ?, registration = ?,
        manufacture_year = CASE WHEN ? THEN ? ELSE manufacture_year END,
        first_registration_year = CASE WHEN ? THEN ? ELSE first_registration_year END,
        version = version + 1
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(
      identity.branchId,
      identity.make,
      identity.model,
      identity.grade ?? null,
      identity.chassis ?? null,
      identity.registration ?? null,
      identity.manufactureYear !== undefined ? 1 : 0,
      identity.manufactureYear ?? null,
      identity.firstRegistrationYear !== undefined ? 1 : 0,
      identity.firstRegistrationYear ?? null,
      eventId,
    ),
  ])

  return updated.meta.changes === 1 ? { id, version: expectedVersion + 1 } : null
}

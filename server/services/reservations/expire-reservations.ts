import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function expireReservations(db: Database, cutoff = Date.now()) {
  const binding = db.$client
  const [expired, released] = await binding.batch([
    binding.prepare(`
      UPDATE reservations SET status = 'expired'
      WHERE status = 'active' AND expires_at <= ?
    `).bind(cutoff),
    // Match both the vehicle and the reservation owner. A sale or import keeps its claim.
    binding.prepare(`
      DELETE FROM vehicle_allocations
      WHERE owner_type = 'reservation' AND (vehicle_id, owner_id) IN (
        SELECT vehicle_id, id FROM reservations WHERE status = 'expired' AND expires_at <= ?
      )
    `).bind(cutoff),
  ])

  return { expired: expired.meta.changes, released: released.meta.changes }
}

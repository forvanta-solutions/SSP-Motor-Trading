import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function expireSaleDrafts(db: Database, cutoff = Date.now()) {
  const binding = db.$client
  const [expired, released] = await binding.batch([
    binding.prepare(`
      UPDATE sales SET status = 'expired'
      WHERE status = 'draft' AND expires_at <= ?
        AND NOT EXISTS (SELECT 1 FROM sale_confirmations WHERE sale_id = sales.id)
    `).bind(cutoff),
    binding.prepare(`
      DELETE FROM vehicle_allocations
      WHERE owner_type = 'sale' AND (vehicle_id, owner_id) IN (
        SELECT vehicle_id, id FROM sales WHERE status = 'expired' AND expires_at <= ?
      )
    `).bind(cutoff),
  ])

  return { expired: expired.meta.changes, released: released.meta.changes }
}

import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function publishCeoApprovalNotifications(db: Database, now = Date.now()) {
  const binding = db.$client
  const cutoff = now - 90 * 24 * 60 * 60 * 1000
  const [prices, saleDrafts] = await binding.batch([
    binding.prepare(`
      INSERT INTO notifications (id, recipient_id, event_type, event_key, record_id, created_at)
      SELECT lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2)
        || '-8' || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))),
        ceo.id, 'vehicle_price_approval_needed', proposal.id, proposal.vehicle_id, proposal.proposed_at
      FROM vehicle_price_proposals AS proposal
      JOIN vehicles AS vehicle ON vehicle.id = proposal.vehicle_id AND vehicle.version = proposal.vehicle_version
      JOIN users AS ceo ON ceo.role = 'ceo' AND ceo.activated_at IS NOT NULL AND ceo.disabled_at IS NULL
      WHERE proposal.status = 'pending' AND proposal.proposed_at BETWEEN ? AND ?
      ON CONFLICT (recipient_id, event_type, event_key) DO NOTHING
    `).bind(cutoff, now),
    binding.prepare(`
      INSERT INTO notifications (id, recipient_id, event_type, event_key, record_id, created_at)
      SELECT lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2)
        || '-8' || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))),
        ceo.id, 'manager_sale_draft_approval_needed', sale.id || ':' || sale.version,
        sale.id, sale.created_at
      FROM sales AS sale
      JOIN users AS ceo ON ceo.role = 'ceo' AND ceo.activated_at IS NOT NULL AND ceo.disabled_at IS NULL
      WHERE sale.created_by_role = 'manager' AND sale.status = 'draft'
        AND (sale.expires_at IS NULL OR sale.expires_at > ?)
        AND sale.created_at BETWEEN ? AND ?
        AND NOT EXISTS (SELECT 1 FROM sale_confirmations WHERE sale_id = sale.id)
        AND NOT EXISTS (SELECT 1 FROM sale_draft_decisions AS decision
          WHERE decision.sale_id = sale.id AND decision.sale_version = sale.version
            AND decision.kind = 'manager_draft')
      ON CONFLICT (recipient_id, event_type, event_key) DO NOTHING
    `).bind(now, cutoff, now),
  ])
  return { prices: prices.meta.changes, saleDrafts: saleDrafts.meta.changes }
}

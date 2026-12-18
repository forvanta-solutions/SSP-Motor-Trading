import {
  activityLogQuerySchema, colomboDayStart, type ActivityLogPage, type ActivityLogRow,
} from '../../../shared/validation/activity-log'
import { requireLocalRole } from '../../utils/local-role-guard'

const pageSize = 25
const day = 24 * 60 * 60 * 1000

// Read-only view of the business audit trail for leadership oversight.
export default defineEventHandler(async (event): Promise<ActivityLogPage> => {
  const { db } = await requireLocalRole(event, ['ceo'])
  const query = activityLogQuerySchema.safeParse(getQuery(event))
  if (!query.success) throw createError({ statusCode: 400, statusMessage: 'Invalid activity filters' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const { page, search, entity, from, to } = query.data
  const fromMs = from ? colomboDayStart(from) : 0
  const toMs = to ? colomboDayStart(to) + day : Number.MAX_SAFE_INTEGER
  const { results } = await db.$client.prepare(`
    SELECT * FROM (
      SELECT audit.id, audit.entity_type AS entityType, audit.entity_id AS entityId,
        CASE audit.entity_type
          WHEN 'sale' THEN (SELECT reference FROM sales WHERE id = audit.entity_id)
          WHEN 'vehicle' THEN (SELECT reference FROM vehicles WHERE id = audit.entity_id)
          WHEN 'reservation' THEN (SELECT reference FROM reservations WHERE id = audit.entity_id)
          WHEN 'quotation' THEN (SELECT reference FROM quotations WHERE id = audit.entity_id)
          WHEN 'customer' THEN (SELECT reference FROM customers WHERE id = audit.entity_id)
          WHEN 'enquiry' THEN (SELECT reference FROM enquiries WHERE id = audit.entity_id)
          WHEN 'import' THEN (SELECT reference FROM vehicle_imports WHERE id = audit.entity_id)
        END AS entityReference,
        audit.action, actor.name AS actorName, actor.role AS actorRole,
        audit.occurred_at AS occurredAt, audit.reason
      FROM business_audit_events AS audit
      JOIN users AS actor ON actor.id = audit.actor_id
      WHERE (?1 = 'all' OR audit.entity_type = ?1)
        AND audit.occurred_at >= ?2 AND audit.occurred_at < ?3
    )
    WHERE ?4 = '' OR instr(lower(action), lower(?4)) > 0 OR instr(lower(actorName), lower(?4)) > 0
      OR instr(upper(COALESCE(entityReference, '')), upper(?4)) > 0
    ORDER BY occurredAt DESC, id DESC
    LIMIT ?5 OFFSET ?6
  `).bind(entity, fromMs, toMs, search, pageSize + 1, (page - 1) * pageSize).all<ActivityLogRow>()

  return { events: results.slice(0, pageSize), hasNextPage: results.length > pageSize }
})

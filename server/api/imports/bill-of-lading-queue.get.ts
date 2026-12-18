import {
  billOfLadingQueueQuerySchema, type BillOfLadingQueuePage, type BillOfLadingQueueRow,
} from '../../../shared/validation/bill-of-lading-queue'
import { requireLocalRole } from '../../utils/local-role-guard'

const pageSize = 25

// Purchased imports and where they stand on Bill of Lading approval. Decisions are still
// recorded through POST /api/imports/:id/bill-of-lading, with its existing checks.
const queue = `
  SELECT imp.id, imp.reference, imp.version, imp.type,
    vehicles.make || ' ' || vehicles.model AS vehicle, vehicles.reference AS vehicleReference,
    customers.name AS customerName, imp.purchased_at AS purchasedAt,
    CASE
      WHEN imp.bill_of_lading_approved_at IS NOT NULL THEN 'approved'
      WHEN imp.held_at IS NOT NULL OR imp.cancelled_at IS NOT NULL THEN 'on_hold'
      WHEN last.decision = 'reject' THEN 'rejected'
      ELSE 'awaiting'
    END AS status,
    last.decided_at AS lastDecidedAt, decider.name AS lastDecidedBy, last.notes AS lastNotes
  FROM vehicle_imports AS imp
  JOIN vehicles ON vehicles.id = imp.vehicle_id
  LEFT JOIN customer_import_terms AS terms ON terms.import_id = imp.id
  LEFT JOIN customers ON customers.id = terms.customer_id
  LEFT JOIN import_bill_of_lading_decisions AS last ON last.id = (
    SELECT decision.id FROM import_bill_of_lading_decisions AS decision
    WHERE decision.import_id = imp.id ORDER BY decision.import_version DESC LIMIT 1
  )
  LEFT JOIN users AS decider ON decider.id = last.decided_by
  WHERE imp.status = 'purchased'
`

export default defineEventHandler(async (event): Promise<BillOfLadingQueuePage> => {
  const { db } = await requireLocalRole(event, ['ceo'])
  const query = billOfLadingQueueQuerySchema.safeParse(getQuery(event))
  if (!query.success) throw createError({ statusCode: 400, statusMessage: 'Invalid Bill of Lading list parameters' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const { page, status } = query.data
  const { results } = await db.$client.prepare(`
    SELECT * FROM (${queue})
    WHERE (?1 = 'all' OR status = ?1)
    ORDER BY CASE WHEN status = 'awaiting' THEN purchasedAt END ASC, purchasedAt DESC, id DESC
    LIMIT ?2 OFFSET ?3
  `).bind(status, pageSize + 1, (page - 1) * pageSize).all<BillOfLadingQueueRow>()

  const counts = await db.$client.prepare(`
    SELECT COUNT(*) AS "all",
      COALESCE(SUM(status = 'awaiting'), 0) AS awaiting,
      COALESCE(SUM(status = 'approved'), 0) AS approved,
      COALESCE(SUM(status = 'rejected'), 0) AS rejected,
      COALESCE(SUM(status = 'on_hold'), 0) AS on_hold
    FROM (${queue})
  `).first<BillOfLadingQueuePage['counts']>()

  return {
    imports: results.slice(0, pageSize),
    hasNextPage: results.length > pageSize,
    counts: counts ?? { all: 0, awaiting: 0, approved: 0, rejected: 0, on_hold: 0 },
  }
})

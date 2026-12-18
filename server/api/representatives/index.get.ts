import {
  representativeDirectoryQuerySchema, type RepresentativeDirectoryPage, type RepresentativeDirectoryRow,
} from '../../../shared/validation/representative-directory'
import { requireLocalRole } from '../../utils/local-role-guard'

const pageSize = 25

// Read-only view of representative accounts and their sales. Accounts are still
// invited and deactivated by the Admin.
export default defineEventHandler(async (event): Promise<RepresentativeDirectoryPage> => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const query = representativeDirectoryQuerySchema.safeParse(getQuery(event))
  if (!query.success) throw createError({ statusCode: 400, statusMessage: 'Invalid representative list parameters' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const { page, search, status } = query.data
  const { results } = await db.$client.prepare(`
    SELECT * FROM (
      SELECT rep.id, rep.name, rep.username, rep.email, rep.phone,
        CASE WHEN rep.disabled_at IS NOT NULL THEN 'inactive'
          WHEN rep.activated_at IS NULL THEN 'pending' ELSE 'active' END AS status,
        (SELECT COUNT(*) FROM sales WHERE sales.representative_id = rep.id
          AND EXISTS (SELECT 1 FROM sale_confirmations AS confirmation WHERE confirmation.sale_id = sales.id)) AS assignedSales,
        (SELECT COUNT(*) FROM sales WHERE sales.representative_id = rep.id AND sales.status = 'draft'
          AND EXISTS (SELECT 1 FROM sale_handovers AS handover
            JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
            WHERE handover.sale_id = sales.id)) AS completedSales,
        COALESCE((SELECT SUM(approval.approved_amount_minor) FROM commission_payout_approvals AS approval
          WHERE approval.representative_id = rep.id), 0) AS approvedCommissionMinor,
        COALESCE((SELECT SUM(payout.amount_minor) FROM commission_payouts AS payout
          JOIN commission_payout_approvals AS approval ON approval.sale_id = payout.sale_id
          WHERE approval.representative_id = rep.id AND payout.status = 'verified'), 0) AS paidCommissionMinor
      FROM users AS rep
      WHERE rep.role = 'representative'
    )
    WHERE (?1 = 'all' OR status = ?1)
      AND (?2 = '' OR instr(lower(name), lower(?2)) > 0 OR instr(lower(username), lower(?2)) > 0
        OR instr(phone, ?2) > 0)
    ORDER BY name COLLATE NOCASE, id
    LIMIT ?3 OFFSET ?4
  `).bind(status, search, pageSize + 1, (page - 1) * pageSize).all<RepresentativeDirectoryRow>()

  return { representatives: results.slice(0, pageSize), hasNextPage: results.length > pageSize }
})

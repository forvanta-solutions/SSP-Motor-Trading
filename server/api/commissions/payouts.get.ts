import {
  commissionPayoutLedgerQuerySchema, type CommissionPayoutLedgerPage, type CommissionPayoutLedgerRow,
} from '../../../shared/validation/commission-payout-ledger'
import { requireLocalRole } from '../../utils/local-role-guard'

const pageSize = 25

// Read-only ledger of approved commissions and their payout state. Recording and
// verifying payouts stays on the sale record, with its existing rules.
const ledger = `
  SELECT approval.sale_id AS saleId, sales.reference AS saleReference,
    vehicles.make || ' ' || vehicles.model AS vehicle, rep.name AS representativeName,
    approval.selling_price_minor AS sellingPriceMinor, approval.approved_amount_minor AS approvedAmountMinor,
    approval.approved_at AS approvedAt,
    payout.reference AS payoutReference, COALESCE(payout.status, 'unpaid') AS payoutStatus,
    payout.method AS payoutMethod, payout.paid_at AS paidAt
  FROM commission_payout_approvals AS approval
  JOIN sales ON sales.id = approval.sale_id
  JOIN vehicles ON vehicles.id = sales.vehicle_id
  JOIN users AS rep ON rep.id = approval.representative_id
  LEFT JOIN commission_payouts AS payout ON payout.sale_id = approval.sale_id
    AND payout.status IN ('pending', 'verified')
`

export default defineEventHandler(async (event): Promise<CommissionPayoutLedgerPage> => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const query = commissionPayoutLedgerQuerySchema.safeParse(getQuery(event))
  if (!query.success) throw createError({ statusCode: 400, statusMessage: 'Invalid ledger parameters' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const { page, search, status } = query.data
  const { results } = await db.$client.prepare(`
    SELECT * FROM (${ledger})
    WHERE (?1 = 'all' OR payoutStatus = ?1)
      AND (?2 = '' OR instr(upper(saleReference), upper(?2)) > 0 OR instr(lower(representativeName), lower(?2)) > 0
        OR instr(upper(COALESCE(payoutReference, '')), upper(?2)) > 0 OR instr(lower(vehicle), lower(?2)) > 0)
    ORDER BY approvedAt DESC, saleId DESC
    LIMIT ?3 OFFSET ?4
  `).bind(status, search, pageSize + 1, (page - 1) * pageSize).all<CommissionPayoutLedgerRow>()

  const totals = await db.$client.prepare(`
    SELECT COUNT(*) AS entries,
      COALESCE(SUM(payoutStatus = 'verified'), 0) AS paidEntries,
      COALESCE(SUM(CASE WHEN payoutStatus = 'verified' THEN approvedAmountMinor ELSE 0 END), 0) AS paidMinor,
      COALESCE(SUM(CASE WHEN payoutStatus = 'unpaid' THEN approvedAmountMinor ELSE 0 END), 0) AS unpaidMinor
    FROM (${ledger})
  `).first<CommissionPayoutLedgerPage['summary']>()

  return {
    entries: results.slice(0, pageSize),
    hasNextPage: results.length > pageSize,
    summary: totals ?? { entries: 0, paidEntries: 0, paidMinor: 0, unpaidMinor: 0 },
  }
})

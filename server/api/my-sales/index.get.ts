import {
  representativeSalesQuerySchema, type RepresentativeSaleRow, type RepresentativeSalesPage,
} from '../../../shared/validation/sales-overview'
import { requireLocalRole } from '../../utils/local-role-guard'
import { saleStatusSql } from '../../utils/sale-status-sql'

const pageSize = 25

// Read-only list of the sales assigned to the signed-in representative. Only their own sales are returned.
export default defineEventHandler(async (event): Promise<RepresentativeSalesPage> => {
  const { db, session } = await requireLocalRole(event, ['representative'])
  const query = representativeSalesQuerySchema.safeParse(getQuery(event))
  if (!query.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sales list parameters' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const { page, search, status } = query.data
  const mine = `
    SELECT sales.id, sales.reference, vehicles.make || ' ' || vehicles.model AS vehicle,
      vehicles.reference AS vehicleReference, customers.name AS customerName,
      ${saleStatusSql} AS status, sales.selling_price_minor AS sellingPriceMinor, sales.created_at AS createdAt
    FROM sales
    JOIN vehicles ON vehicles.id = sales.vehicle_id
    JOIN customers ON customers.id = sales.customer_id
    WHERE sales.representative_id = ?2
  `
  const { results } = await db.$client.prepare(`
    SELECT * FROM (${mine})
    WHERE (?3 = 'all' OR status = ?3)
      AND (?4 = '' OR instr(upper(reference), upper(?4)) > 0 OR instr(upper(vehicleReference), upper(?4)) > 0
        OR instr(lower(vehicle), lower(?4)) > 0 OR instr(lower(customerName), lower(?4)) > 0)
    ORDER BY createdAt DESC, id DESC
    LIMIT ?5 OFFSET ?6
  `).bind(Date.now(), session.userId, status, search, pageSize + 1, (page - 1) * pageSize).all<RepresentativeSaleRow>()

  const total = await db.$client.prepare('SELECT COUNT(*) AS total FROM sales WHERE representative_id = ?1')
    .bind(session.userId).first<{ total: number }>()

  return { sales: results.slice(0, pageSize), hasNextPage: results.length > pageSize, total: total?.total ?? 0 }
})

import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { saleHandovers } from '../../../../database/schema/sale-handovers'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })

  const draft = await db.select({
    version: saleHandovers.version,
    collectorName: saleHandovers.collectorName,
    collectorPhone: saleHandovers.collectorPhone,
    collectorRelationship: saleHandovers.collectorRelationship,
    mileage: saleHandovers.mileage,
    deliveredAt: saleHandovers.deliveredAt,
    checklist: saleHandovers.checklist,
    submitted: sql<boolean>`EXISTS (SELECT 1 FROM sale_handover_submissions WHERE handover_id = ${saleHandovers.id})`.mapWith(Boolean),
  }).from(saleHandovers).where(eq(saleHandovers.saleId, id.data)).get()

  return { draft: draft ?? null }
})

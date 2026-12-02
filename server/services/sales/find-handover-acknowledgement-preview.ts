import { and, eq } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { branches } from '../../../database/schema/branches'
import { saleHandoverCompletions } from '../../../database/schema/sale-handover-completions'
import { saleHandovers } from '../../../database/schema/sale-handovers'
import { findSaleInvoiceVersion } from './find-sale-invoice-version'

export async function findHandoverAcknowledgementPreview(db: ReturnType<typeof drizzle>, saleId: string) {
  const handover = await db.select({
    reference: saleHandoverCompletions.reference,
    finalizedAt: saleHandoverCompletions.finalizedAt,
    deliveredAt: saleHandovers.deliveredAt,
    branchName: branches.name,
    collectorName: saleHandovers.collectorName,
    collectorId: saleHandovers.collectorId,
    collectorPhone: saleHandovers.collectorPhone,
    collectorRelationship: saleHandovers.collectorRelationship,
    mileage: saleHandovers.mileage,
    checklist: saleHandovers.checklist,
  }).from(saleHandovers)
    .innerJoin(saleHandoverCompletions, and(
      eq(saleHandoverCompletions.handoverId, saleHandovers.id),
      eq(saleHandoverCompletions.handoverVersion, saleHandovers.version),
    ))
    .innerJoin(branches, eq(branches.id, saleHandovers.branchId))
    .where(eq(saleHandovers.saleId, saleId)).get()
  if (!handover || handover.deliveredAt === null) return null
  const invoice = await findSaleInvoiceVersion(db, saleId)
  if (!invoice) return null
  return { ...handover, deliveredAt: handover.deliveredAt, invoice }
}

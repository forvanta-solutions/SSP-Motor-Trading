import { and, desc, eq, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { saleInvoices, saleInvoiceVersions } from '../../../database/schema/sale-invoices'

type Database = ReturnType<typeof drizzle>

export function findSaleInvoiceVersion(db: Database, saleId: string, version?: number) {
  return db.select({
    reference: saleInvoices.reference,
    saleReference: saleInvoiceVersions.saleReference,
    version: saleInvoiceVersions.version,
    issuedAt: saleInvoiceVersions.issuedAt,
    customerName: saleInvoiceVersions.customerName,
    customerAddress: saleInvoiceVersions.customerAddress,
    vehicleMake: saleInvoiceVersions.vehicleMake,
    vehicleModel: saleInvoiceVersions.vehicleModel,
    vehicleChassis: saleInvoiceVersions.vehicleChassis,
    vehicleRegistration: saleInvoiceVersions.vehicleRegistration,
    sellingPriceMinor: saleInvoiceVersions.sellingPriceMinor,
    previousSellingPriceMinor: sql<number | null>`(
      SELECT previous.selling_price_minor FROM sale_invoice_versions AS previous
      WHERE previous.invoice_id = ${saleInvoiceVersions.invoiceId}
        AND previous.version < ${saleInvoiceVersions.version}
      ORDER BY previous.version DESC LIMIT 1
    )`,
    revisionReason: saleInvoiceVersions.revisionReason,
  }).from(saleInvoices)
    .innerJoin(saleInvoiceVersions, eq(saleInvoiceVersions.invoiceId, saleInvoices.id))
    .where(and(
      eq(saleInvoices.saleId, saleId),
      version === undefined ? undefined : eq(saleInvoiceVersions.version, version),
    ))
    .orderBy(desc(saleInvoiceVersions.version))
    .get()
}

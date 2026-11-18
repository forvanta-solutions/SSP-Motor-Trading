import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { saleInvoices, saleInvoiceVersions } from '../../../../database/schema/sale-invoices'
import { DocumentPreviewFontError } from '../../../services/documents/create-document-preview'
import { renderInvoicePreview } from '../../../services/sales/render-invoice-preview'
import { requireLocalRole } from '../../../utils/local-role-guard'

const invoiceQuerySchema = z.object({
  version: z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().positive()).optional(),
  format: z.literal('pdf').optional(),
})

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const query = invoiceQuerySchema.safeParse(getQuery(event))
  if (!id.success || !query.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID or invoice version' })
  }

  const { version } = query.data
  const invoice = await db.select({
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
    revisionReason: saleInvoiceVersions.revisionReason,
  }).from(saleInvoices)
    .innerJoin(saleInvoiceVersions, eq(saleInvoiceVersions.invoiceId, saleInvoices.id))
    .where(and(
      eq(saleInvoices.saleId, id.data),
      version === undefined ? undefined : eq(saleInvoiceVersions.version, version),
    ))
    .orderBy(desc(saleInvoiceVersions.version))
    .get()

  if (!invoice) throw createError({ statusCode: 404, statusMessage: 'Issued invoice version not found' })
  if (query.data.format === 'pdf') {
    try {
      const bytes = await renderInvoicePreview(invoice)
      return new Response(new Uint8Array(bytes), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="invoice-v${invoice.version}-preview.pdf"`,
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      })
    } catch (error: unknown) {
      if (error instanceof DocumentPreviewFontError) {
        throw createError({ statusCode: 422, statusMessage: error.message })
      }
      throw error
    }
  }
  return invoice
})

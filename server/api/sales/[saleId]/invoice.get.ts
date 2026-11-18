import { z } from 'zod'
import { DocumentPreviewFontError } from '../../../services/documents/create-document-preview'
import { findSaleInvoiceVersion } from '../../../services/sales/find-sale-invoice-version'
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

  const invoice = await findSaleInvoiceVersion(db, id.data, query.data.version)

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

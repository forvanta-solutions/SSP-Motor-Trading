import { z } from 'zod'
import { DocumentPreviewFontError } from '../../../services/documents/create-document-preview'
import { readSalePaymentStatement } from '../../../services/sales/read-sale-payment-statement'
import { renderSalePaymentStatement } from '../../../services/sales/render-sale-payment-statement'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  const statement = await readSalePaymentStatement(db, id.data)
  if (!statement) throw createError({ statusCode: 404, statusMessage: 'Confirmed sale not found' })

  try {
    const pdf = await renderSalePaymentStatement(statement)
    return new Response(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="customer-payment-statement-preview.pdf"',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    if (error instanceof DocumentPreviewFontError) throw createError({ statusCode: 422, statusMessage: error.message })
    throw error
  }
})

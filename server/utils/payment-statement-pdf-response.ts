import { createError } from 'h3'
import { DocumentPreviewFontError } from '../services/documents/create-document-preview'
import { renderPaymentStatement } from '../services/documents/render-payment-statement'
import type { PaymentStatement } from '../services/sales/read-sale-payment-statement'

export async function paymentStatementPdfResponse(statement: PaymentStatement) {
  try {
    const pdf = await renderPaymentStatement(statement)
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
}

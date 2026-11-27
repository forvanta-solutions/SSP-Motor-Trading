import { z } from 'zod'
import { formatLkrMinorUnits } from '../../../../shared/money/lkr'
import { formatColomboDateInput } from '../../../../shared/time/colombo'
import { createDocumentPreview, DocumentPreviewFontError } from '../../../services/documents/create-document-preview'
import { readRefundVoucher } from '../../../services/payments/read-refund-voucher'
import { requireLocalRole } from '../../../utils/local-role-guard'

const methods = { cash: 'Cash', bank_transfer: 'Bank transfer', cheque: 'Cheque' }

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'refundId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid refund ID' })
  const voucher = await readRefundVoucher(db, id.data)
  if (!voucher) throw createError({ statusCode: 404, statusMessage: 'Verified refund not found' })

  try {
    const { write, save } = await createDocumentPreview(`Refund Voucher | ${voucher.reference}`)
    write(`Customer: ${voucher.customerName} (${voucher.customerReference})`)
    if (voucher.saleReference) write(`Sale: ${voucher.saleReference}`)
    if (voucher.importReference) write(`Import: ${voucher.importReference}`)
    write(`Original payment: ${voucher.paymentReference}`)
    write(`Refund: LKR ${formatLkrMinorUnits(voucher.amountMinor)} | ${methods[voucher.method]}`)
    write(`Executed: ${formatColomboDateInput(voucher.executedAt)} | Verified: ${formatColomboDateInput(voucher.verifiedAt)} (Sri Lanka dates)`)
    write(`Approved reason: ${voucher.reason}`)
    return new Response(new Uint8Array(await save()), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="refund-voucher-preview.pdf"',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    if (error instanceof DocumentPreviewFontError) throw createError({ statusCode: 422, statusMessage: error.message })
    throw error
  }
})

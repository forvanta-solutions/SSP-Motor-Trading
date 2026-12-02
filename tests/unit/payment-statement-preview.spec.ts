import { PageSizes, PDFDocument } from 'pdf-lib'
import { expect, it } from 'vitest'
import { renderPaymentStatement } from '../../server/services/documents/render-payment-statement'
import type { PaymentStatement } from '../../server/services/sales/read-sale-payment-statement'

const statement: PaymentStatement = {
  sale: {
    reference: 'SAL-2026-000001', importReference: null, customerName: 'Synthetic Customer',
    customerReference: 'CUS-000001', vehicleReference: 'VEH-2026-000001',
    vehicleMake: 'Synthetic', vehicleModel: 'Vehicle', sellingPriceMinor: 1_000_000,
    advanceMinor: 0, downPaymentMinor: 500_000, settlementSource: 'customer', status: 'Confirmed',
  },
  totals: {
    advanceMinor: 0, downPaymentMinor: 500_000, finalBalanceMinor: 500_000,
    totalMinor: 1_000_000, grossMinor: '1000000', refundMinor: '0', correctionReductionMinor: '0',
  },
  entries: Array.from({ length: 90 }, (_, index) => ({
    kind: 'payment' as const, paymentReference: `PAY-2026-${String(index + 1).padStart(6, '0')}`,
    reference: `REC-2026-${String(index + 1).padStart(6, '0')}`,
    stage: 'final_balance' as const, payer: 'customer' as const, payerName: null,
    amountMinor: 100, occurredAt: Date.parse('2026-12-10T12:00:00Z'),
    reason: null, description: null,
  })),
}

it('paginates a long A4 payment statement activity table', async () => {
  const pdf = await PDFDocument.load(await renderPaymentStatement(statement))
  expect(pdf.getTitle()).toBe('Customer Payment Statement | SAL-2026-000001 - Internal preview')
  expect(pdf.getPageCount()).toBeGreaterThan(1)
  for (const page of pdf.getPages()) {
    expect(page.getSize()).toEqual({ width: PageSizes.A4[0], height: PageSizes.A4[1] })
  }
})

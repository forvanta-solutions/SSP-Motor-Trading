import { PageSizes, PDFDocument } from 'pdf-lib'
import { expect, it } from 'vitest'
import { DocumentPreviewFontError } from '../../server/services/documents/create-document-preview'
import { renderInvoicePreview } from '../../server/services/sales/render-invoice-preview'

const snapshot = {
  reference: 'INV-2026-000001', saleReference: 'SAL-2026-000001', version: 1,
  issuedAt: Date.parse('2026-12-10T12:00:00Z'), customerName: 'Synthetic Customer',
  customerAddress: 'Synthetic address', vehicleMake: 'Synthetic', vehicleModel: 'Test vehicle',
  vehicleChassis: 'TEST-CHASSIS', vehicleRegistration: null, sellingPriceMinor: 4_000_000_000,
  previousSellingPriceMinor: null, revisionReason: null,
}

it('renders a versioned A4 invoice preview and paginates long addresses', async () => {
  const original = await PDFDocument.load(await renderInvoicePreview(snapshot))
  expect(original.getTitle()).toBe('Sales Invoice | INV-2026-000001 | Version 1 - Internal preview')
  expect(original.getPageCount()).toBe(1)
  expect(original.getPage(0).getSize()).toEqual({ width: PageSizes.A4[0], height: PageSizes.A4[1] })
  const long = await PDFDocument.load(await renderInvoicePreview({
    ...snapshot, customerAddress: Array.from({ length: 65 }, () => 'Synthetic address line').join('\n'),
  }))
  expect(long.getPageCount()).toBeGreaterThan(1)
})

it('reports characters that the preview font cannot render', async () => {
  await expect(renderInvoicePreview({ ...snapshot, customerName: 'Test 車' })).rejects.toThrow(DocumentPreviewFontError)
})

import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import {
  QuotationPreviewFontError,
  quotationPreviewSnapshotSchema,
  renderQuotationPreview,
} from '../../server/services/quotations/render-quotation-preview'

const snapshot = quotationPreviewSnapshotSchema.parse({
  schemaVersion: 1, reference: 'QUO-2026-000001', revision: 1, type: 'import',
  customerReference: 'CUS-000001', customerName: 'Synthetic Customer',
  vehicleReference: null, make: null, model: null, grade: null, manufactureYear: null,
  exteriorColor: null, bodyType: null, fuelType: null, transmission: null, engineCapacityCc: null,
  vehicleRequirements: 'Hybrid SUV', priceBasis: 'estimated', quotedPriceMinor: 5_000_000_000,
  advanceMinor: 500_000_000, downPaymentMinor: 3_500_000_000, finalBalanceMinor: 1_000_000_000,
  downPaymentTiming: 'Before delivery', finalSettlementSource: 'both',
  expiresAt: Date.parse('2026-12-11T18:30:00Z'), warranty: null, deliveryEstimate: null, terms: null,
})

describe('quotation PDF preview', () => {
  it('creates a readable one-page preview and paginates long terms', async () => {
    const preview = await PDFDocument.load(await renderQuotationPreview(snapshot))
    expect(preview.getTitle()).toContain('Internal preview')
    expect(preview.getPageCount()).toBe(1)
    const longPreview = await PDFDocument.load(await renderQuotationPreview({
      ...snapshot, terms: Array.from({ length: 60 }, () => 'Synthetic test terms').join('\n'),
    }))
    expect(longPreview.getPageCount()).toBeGreaterThan(1)
  })

  it('reports text the preview font cannot display', async () => {
    await expect(renderQuotationPreview({ ...snapshot, customerName: 'Test 車' })).rejects.toThrow(QuotationPreviewFontError)
  })
})

import { PageSizes, PDFDocument } from 'pdf-lib'
import { expect, it } from 'vitest'
import { DocumentPreviewFontError } from '../../server/services/documents/create-document-preview'
import { renderHandoverAcknowledgementPreview } from '../../server/services/sales/render-handover-acknowledgement-preview'
import { handoverChecklistKeys } from '../../shared/validation/handover'
import type { HandoverChecklist } from '../../shared/validation/handover'

const checklist = Object.fromEntries(handoverChecklistKeys.map(key => [key, 'complete'])) as HandoverChecklist
const snapshot = {
  reference: 'HND-2026-000001', finalizedAt: Date.parse('2026-12-10T12:05:00Z'),
  deliveredAt: Date.parse('2026-12-10T12:00:00Z'), branchName: 'Synthetic branch',
  collectorName: 'Synthetic collector', collectorId: 'TEST-ID', collectorPhone: '0000000000',
  collectorRelationship: 'Customer', mileage: 12, checklist,
  invoice: {
    saleReference: 'SAL-2026-000001', customerName: 'Synthetic Customer',
    vehicleMake: 'Synthetic', vehicleModel: 'Vehicle', vehicleChassis: 'TEST-CHASSIS',
    vehicleRegistration: null,
  },
}

it('renders a completed handover as an A4 internal preview', async () => {
  const pdf = await PDFDocument.load(await renderHandoverAcknowledgementPreview(snapshot))
  expect(pdf.getTitle()).toBe('Vehicle Handover Acknowledgement | HND-2026-000001 - Internal preview')
  expect(pdf.getPageCount()).toBe(1)
  expect(pdf.getPage(0).getSize()).toEqual({ width: PageSizes.A4[0], height: PageSizes.A4[1] })
})

it('rejects characters unsupported by the temporary preview font', async () => {
  await expect(renderHandoverAcknowledgementPreview({
    ...snapshot, collectorName: 'Test 車',
  })).rejects.toThrow(DocumentPreviewFontError)
})

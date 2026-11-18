import { z } from 'zod'
import { formatLkrMinorUnits } from '../../../shared/money/lkr'
import { formatColomboDateInput } from '../../../shared/time/colombo'
import { createDocumentPreview } from '../documents/create-document-preview'

const optionalText = z.string().nullable()
const money = z.number().int().nonnegative()
export const quotationPreviewSnapshotSchema = z.object({
  schemaVersion: z.literal(1),
  reference: z.string().regex(/^QUO-\d{4}-\d{6}$/),
  revision: z.number().int().positive(),
  type: z.enum(['local', 'import']),
  customerReference: z.string(),
  customerName: z.string(),
  vehicleReference: optionalText,
  make: optionalText,
  model: optionalText,
  grade: optionalText,
  manufactureYear: z.number().int().nullable(),
  exteriorColor: optionalText,
  bodyType: optionalText,
  fuelType: optionalText,
  transmission: optionalText,
  engineCapacityCc: z.number().int().nullable(),
  vehicleRequirements: optionalText,
  priceBasis: z.enum(['fixed', 'estimated']),
  quotedPriceMinor: money,
  advanceMinor: money,
  downPaymentMinor: money,
  finalBalanceMinor: money,
  downPaymentTiming: z.string(),
  finalSettlementSource: z.enum(['customer', 'finance_company', 'both']),
  expiresAt: z.number().int().positive(),
  warranty: optionalText,
  deliveryEstimate: optionalText,
  terms: optionalText,
})

type Snapshot = z.infer<typeof quotationPreviewSnapshotSchema>
const settlementLabels = { customer: 'Customer', finance_company: 'Finance company', both: 'Customer and finance company' }

export { DocumentPreviewFontError as QuotationPreviewFontError } from '../documents/create-document-preview'

export async function renderQuotationPreview(snapshot: Snapshot) {
  const { write, save } = await createDocumentPreview(`Vehicle Quotation | ${snapshot.reference} | Revision ${snapshot.revision}`)

  const lkr = (amount: number) => `LKR ${formatLkrMinorUnits(amount)}`
  write(`Customer: ${snapshot.customerName} (${snapshot.customerReference})`)
  write(`Valid through: ${formatColomboDateInput(snapshot.expiresAt - 1)} (Sri Lanka date)`)
  if (snapshot.type === 'local') {
    const vehicle = [snapshot.vehicleReference, snapshot.make, snapshot.model, snapshot.grade, snapshot.manufactureYear]
      .filter(value => value !== null).join(' ')
    write(`Vehicle: ${vehicle}`)
    const specs = [snapshot.exteriorColor, snapshot.bodyType, snapshot.fuelType, snapshot.transmission,
      snapshot.engineCapacityCc === null ? null : `${snapshot.engineCapacityCc} cc`]
      .filter(Boolean).join(', ')
    if (specs) write(`Specifications: ${specs}`)
  } else if (snapshot.vehicleRequirements) {
    write(`Vehicle requirements: ${snapshot.vehicleRequirements}`)
  }
  write(`Quoted price: ${lkr(snapshot.quotedPriceMinor)} (${snapshot.priceBasis})`)
  if (snapshot.type === 'import') write(`Advance: ${lkr(snapshot.advanceMinor)}`)
  write(`Down payment: ${lkr(snapshot.downPaymentMinor)}`)
  write(`Down payment timing: ${snapshot.downPaymentTiming}`)
  write(`Planned final balance: ${lkr(snapshot.finalBalanceMinor)}`)
  write(`Final settlement source: ${settlementLabels[snapshot.finalSettlementSource]}`)
  if (snapshot.warranty) write(`Warranty: ${snapshot.warranty}`)
  if (snapshot.deliveryEstimate) write(`Delivery estimate: ${snapshot.deliveryEstimate}`)
  if (snapshot.terms) write(`Terms: ${snapshot.terms}`)
  return save()
}

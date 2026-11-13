import { PageSizes, PDFDocument, StandardFonts } from 'pdf-lib'
import { z } from 'zod'
import { formatLkrMinorUnits } from '../../../shared/money/lkr'
import { formatColomboDateInput } from '../../../shared/time/colombo'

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

export class QuotationPreviewFontError extends Error {}

export async function renderQuotationPreview(snapshot: Snapshot) {
  const pdf = await PDFDocument.create()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const titleFont = await pdf.embedFont(StandardFonts.HelveticaBold)
  const margin = 48
  const fontSize = 11
  const lineHeight = 16
  const availableWidth = PageSizes.A4[0] - margin * 2
  pdf.setTitle(`Vehicle Quotation ${snapshot.reference} - Internal preview`)

  function newPage() {
    const page = pdf.addPage(PageSizes.A4)
    page.drawText('SSP Motor Trading (Pvt) Ltd', { x: margin, y: page.getHeight() - 52, size: 16, font: titleFont })
    page.drawText(`Vehicle Quotation | ${snapshot.reference} | Revision ${snapshot.revision}`, {
      x: margin, y: page.getHeight() - 76, size: fontSize, font: titleFont,
    })
    page.drawText('Internal preview - for review only', { x: margin, y: page.getHeight() - 96, size: fontSize, font })
    return page
  }

  let page = newPage()
  let y = page.getHeight() - 130
  function write(text: string) {
    const normalized = text.replaceAll('\t', ' ').replace(/\r\n?/g, '\n')
    try {
      font.encodeText(normalized.replaceAll('\n', ''))
    } catch {
      throw new QuotationPreviewFontError('The preview font cannot display some characters in this quotation')
    }
    for (const paragraph of normalized.split('\n')) {
      let line = ''
      for (const word of paragraph.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word
        if (font.widthOfTextAtSize(next, fontSize) <= availableWidth) {
          line = next
          continue
        }
        if (line) drawLine(line)
        line = ''
        for (const letter of word) {
          if (font.widthOfTextAtSize(line + letter, fontSize) > availableWidth) {
            drawLine(line)
            line = ''
          }
          line += letter
        }
      }
      drawLine(line)
    }
  }

  function drawLine(line: string) {
    if (y < margin) {
      page = newPage()
      y = page.getHeight() - 130
    }
    if (line) page.drawText(line, { x: margin, y, size: fontSize, font })
    y -= lineHeight
  }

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
  return pdf.save()
}

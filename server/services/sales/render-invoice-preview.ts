import { formatLkrMinorUnits } from '../../../shared/money/lkr'
import { formatColomboDateInput } from '../../../shared/time/colombo'
import { createDocumentPreview } from '../documents/create-document-preview'

interface InvoicePreview {
  reference: string
  saleReference: string
  version: number
  issuedAt: number
  customerName: string
  customerAddress: string
  vehicleMake: string
  vehicleModel: string
  vehicleChassis: string
  vehicleRegistration: string | null
  sellingPriceMinor: number
  previousSellingPriceMinor: number | null
  revisionReason: string | null
}

export async function renderInvoicePreview(invoice: InvoicePreview) {
  const { write, save } = await createDocumentPreview(`Sales Invoice | ${invoice.reference} | Version ${invoice.version}`)
  write(`Sale reference: ${invoice.saleReference}`)
  write(`Issue date: ${formatColomboDateInput(invoice.issuedAt)} (Sri Lanka date)`)
  write(`Customer: ${invoice.customerName}`)
  write(`Address: ${invoice.customerAddress}`)
  write(`Vehicle: ${invoice.vehicleMake} ${invoice.vehicleModel}`)
  write(`Chassis: ${invoice.vehicleChassis}`)
  if (invoice.vehicleRegistration) write(`Registration: ${invoice.vehicleRegistration}`)
  if (invoice.previousSellingPriceMinor !== null) {
    write(`Previous approved selling price: LKR ${formatLkrMinorUnits(invoice.previousSellingPriceMinor)}`)
  }
  write(`Invoice total: LKR ${formatLkrMinorUnits(invoice.sellingPriceMinor)}`)
  if (invoice.revisionReason) write(`Revision reason: ${invoice.revisionReason}`)
  return save()
}

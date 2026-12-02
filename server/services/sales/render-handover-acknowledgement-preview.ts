import { businessTimeZone } from '../../../shared/time/colombo'
import { handoverChecklistKeys, handoverChecklistLabels } from '../../../shared/validation/handover'
import type { HandoverChecklist } from '../../../shared/validation/handover'
import { createDocumentPreview } from '../documents/create-document-preview'

interface Preview {
  reference: string
  finalizedAt: number
  deliveredAt: number
  branchName: string
  collectorName: string
  collectorId: string
  collectorPhone: string
  collectorRelationship: string
  mileage: number
  checklist: HandoverChecklist
  invoice: {
    saleReference: string
    customerName: string
    vehicleMake: string
    vehicleModel: string
    vehicleChassis: string
    vehicleRegistration: string | null
  }
}

const dateTime = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: businessTimeZone,
})

export async function renderHandoverAcknowledgementPreview(input: Preview) {
  const { write, save } = await createDocumentPreview(`Vehicle Handover Acknowledgement | ${input.reference}`)
  write(`Sale reference: ${input.invoice.saleReference}`)
  write(`Finalized: ${dateTime.format(input.finalizedAt)} (Sri Lanka time)`)
  write(`Delivered: ${dateTime.format(input.deliveredAt)} (Sri Lanka time)`)
  write(`SSP branch: ${input.branchName}`)
  write(`Customer: ${input.invoice.customerName}`)
  write(`Collector: ${input.collectorName}`)
  write(`Collector ID: ${input.collectorId}`)
  write(`Collector phone: ${input.collectorPhone}`)
  if (input.collectorRelationship) write(`Relationship: ${input.collectorRelationship}`)
  write(`Vehicle: ${input.invoice.vehicleMake} ${input.invoice.vehicleModel}`)
  write(`Chassis: ${input.invoice.vehicleChassis}`)
  if (input.invoice.vehicleRegistration) write(`Registration: ${input.invoice.vehicleRegistration}`)
  write(`Mileage at handover: ${input.mileage}`)
  write('')
  write('Handover checklist')
  for (const key of handoverChecklistKeys) {
    write(`${handoverChecklistLabels[key]}: ${input.checklist[key].replaceAll('_', ' ')}`)
  }
  write('')
  write('Customer or collector acknowledgement: ____________________')
  write('SSP authorized signatory: ____________________')
  return save()
}

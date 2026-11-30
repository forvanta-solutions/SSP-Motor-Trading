import { z } from 'zod'

export const handoverChecklistLabels = {
  keys: 'Keys and spare keys',
  registration: 'Registration',
  invoice: 'Invoice',
  agreement: 'Agreement',
  paymentEvidence: 'Receipts or payment evidence',
  importClearance: 'Import clearance',
  warranty: 'Warranty',
  ownerManual: 'Owner manual',
  accessories: 'Accessories',
  acknowledgement: 'Customer acknowledgement',
} as const

export const handoverChecklistKeys = Object.keys(handoverChecklistLabels) as (keyof typeof handoverChecklistLabels)[]
const handoverChecklistSchema = z.record(z.enum(handoverChecklistKeys), z.enum(['pending', 'complete', 'not_applicable']))

export const saveHandoverSchema = z.strictObject({
  version: z.number().int().min(0).max(2147483646),
  collectorName: z.string().trim().min(1).max(150),
  collectorId: z.string().trim().min(1).max(80).optional(),
  collectorPhone: z.string().trim().min(1).max(40),
  collectorRelationship: z.string().trim().max(100),
  mileage: z.number().int().min(0).max(2147483647),
  deliveredAt: z.iso.datetime({ offset: true }).nullable(),
  checklist: handoverChecklistSchema,
}).refine(input => input.version > 0 || input.collectorId !== undefined, {
  path: ['collectorId'],
  message: 'Enter the collector ID for a new handover draft.',
})

export type HandoverChecklist = z.output<typeof handoverChecklistSchema>
export type SaveHandover = z.output<typeof saveHandoverSchema>

export const reviewHandoverSchema = z.strictObject({
  version: z.number().int().positive(),
  decision: z.enum(['approve', 'reject']),
  reason: z.string().trim().max(500),
}).refine(input => input.decision !== 'reject' || input.reason.length > 0, {
  path: ['reason'], message: 'Explain the rejection.',
})

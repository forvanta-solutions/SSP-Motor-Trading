import { z } from 'zod'

export const legalContentKindSchema = z.enum(['privacy', 'terms'])

export const legalContentRevisionSchema = z.strictObject({
  body: z.string().trim().min(1).max(50_000),
})

export const publishLegalContentSchema = z.strictObject({
  revisionId: z.uuid(),
})

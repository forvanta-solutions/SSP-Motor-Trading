import { z } from 'zod'

export const homeHeroRevisionSchema = z.strictObject({
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(500),
})

export const publishWebsiteRevisionSchema = z.strictObject({
  revisionId: z.uuid(),
})

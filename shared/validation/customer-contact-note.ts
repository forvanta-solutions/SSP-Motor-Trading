import { z } from 'zod'

export const customerContactNoteSchema = z.strictObject({
  channel: z.string().trim().min(1).max(50),
  contactDate: z.iso.date(),
  note: z.string().trim().min(1).max(500),
})

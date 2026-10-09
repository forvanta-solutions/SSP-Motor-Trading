import { z } from 'zod'

export const changePhoneSchema = z.strictObject({
  phone: z.string().trim().min(1).max(32),
})

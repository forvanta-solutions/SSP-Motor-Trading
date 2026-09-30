import { z } from 'zod'

export const accountInvitationSchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
  username: z.string().trim().regex(/^[a-zA-Z0-9._-]{3,64}$/),
  email: z.string().trim().pipe(z.email().max(254)),
  phone: z.string().trim().min(1).max(32),
  role: z.enum(['ceo', 'manager', 'staff', 'representative']),
})

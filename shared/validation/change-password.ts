import { z } from 'zod'
import { hasMinimumPasswordLength, minimumPasswordLength } from './password-link'

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().max(128).refine(hasMinimumPasswordLength, {
    message: `Use at least ${minimumPasswordLength} characters.`,
  }),
  confirmation: z.string().min(1).max(128),
}).refine(input => input.newPassword !== input.currentPassword, {
  path: ['newPassword'],
  message: 'Choose a different password.',
}).refine(input => input.confirmation === input.newPassword, {
  path: ['confirmation'],
  message: 'Passwords must match.',
})

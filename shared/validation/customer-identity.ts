import { z } from 'zod'

export const customerPhoneSchema = z.string().trim().max(40).transform((value) => {
  const compact = value.replace(/[ ()-]/g, '')
  if (/^0[1-9]\d{8}$/.test(compact)) return '+94' + compact.slice(1)
  if (compact.startsWith('00')) return '+' + compact.slice(2)
  return compact
}).pipe(z.string().regex(/^\+[1-9]\d{6,14}$/, 'Enter a Sri Lankan number or include the international country code.')
  .refine(phone => !phone.startsWith('+94') || /^\+94[1-9]\d{8}$/.test(phone), 'Enter a valid Sri Lankan phone number.'))

export const customerIdentitySchema = z.strictObject({
  name: z.string().trim().min(1).max(150),
  phone: customerPhoneSchema,
  email: z.string().trim().max(254).toLowerCase().pipe(z.email()),
  identityType: z.enum(['nic', 'passport']),
  identityNumber: z.string().trim().min(1).max(64).toUpperCase(),
  address: z.string().trim().max(500).transform(value => value || null).nullish(),
})

export const customerContactEditSchema = customerIdentitySchema
  .pick({ name: true, phone: true, email: true, address: true })
  .extend({ version: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER - 1) })

export const customerIdentityEditSchema = customerIdentitySchema
  .pick({ identityType: true, identityNumber: true })
  .extend({ version: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER - 1) })

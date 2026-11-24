import { z } from 'zod'

export const paymentReferenceSchema = z.string().trim().toUpperCase().regex(/^PAY-[1-9]\d{3}-(?!000000)\d{6}$/)

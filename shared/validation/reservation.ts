import { z } from 'zod'

const expiryFields = {
  expiryDate: z.iso.date(),
  expiryTime: z.iso.time({ precision: -1 }),
}

function parseColomboExpiry(expiryDate: string, expiryTime: string) {
  return Date.parse(`${expiryDate}T${expiryTime}:00+05:30`)
}

export const createReservationSchema = z.strictObject({
  customerId: z.uuid(),
  vehicleId: z.uuid(),
  ...expiryFields,
  notes: z.string().trim().max(500).transform(value => value || null).nullish(),
}).transform(({ expiryDate, expiryTime, ...input }) => ({
  ...input,
  expiresAt: parseColomboExpiry(expiryDate, expiryTime),
}))

export const extendReservationSchema = z.strictObject({
  ...expiryFields,
  expectedExpiry: z.number().int().positive(),
  reason: z.string().trim().min(1).max(500),
}).transform(({ expiryDate, expiryTime, ...input }) => ({
  ...input,
  expiresAt: parseColomboExpiry(expiryDate, expiryTime),
}))

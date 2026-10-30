import { z } from 'zod'

export const createReservationSchema = z.strictObject({
  customerId: z.uuid(),
  vehicleId: z.uuid(),
  expiryDate: z.iso.date(),
  expiryTime: z.iso.time({ precision: -1 }),
  notes: z.string().trim().max(500).transform(value => value || null).nullish(),
}).transform(({ expiryDate, expiryTime, ...input }) => ({
  ...input,
  expiresAt: Date.parse(`${expiryDate}T${expiryTime}:00+05:30`),
}))

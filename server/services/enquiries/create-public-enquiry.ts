import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import { enquiries } from '../../../database/schema/enquiries'
import type { publicEnquirySchema } from '../../../shared/validation/public-enquiry'
import { publicVehicleEligibilitySql } from '../public/catalogue-list'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>
type Input = z.output<typeof publicEnquirySchema>

export async function createPublicEnquiry(db: Database, input: Input) {
  let vehicleId: string | null = null
  if (input.vehicleReference) {
    const vehicle = await db.$client.prepare(`
      SELECT vehicle.id FROM vehicles AS vehicle
      WHERE vehicle.reference = ? AND ${publicVehicleEligibilitySql}
    `).bind(input.vehicleReference).first<{ id: string }>()
    if (!vehicle) return null
    vehicleId = vehicle.id
  }
  const createdAt = Date.now()
  const reference = await allocateReference(db, 'ENQ', createdAt)
  await db.insert(enquiries).values({
    id: crypto.randomUUID(), reference, channel: 'website',
    name: input.name, phone: input.phone || null, email: input.email || null,
    message: input.message, vehicleId, consentAt: createdAt, createdAt,
  })
  return { reference }
}

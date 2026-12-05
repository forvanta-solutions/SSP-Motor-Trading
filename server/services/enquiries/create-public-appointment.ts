import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import { appointmentRequests } from '../../../database/schema/appointment-requests'
import { enquiries } from '../../../database/schema/enquiries'
import type { publicAppointmentSchema } from '../../../shared/validation/public-appointment'
import { publicVehicleEligibilitySql } from '../public/catalogue-list'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>
type Input = z.output<typeof publicAppointmentSchema>

export async function createPublicAppointment(db: Database, input: Input) {
  let vehicleId: string | null = null
  if (input.kind === 'test_drive') {
    if (!input.vehicleReference) return null
    const vehicle = await db.$client.prepare(`
      SELECT vehicle.id FROM vehicles AS vehicle
      WHERE vehicle.reference = ? AND ${publicVehicleEligibilitySql}
    `).bind(input.vehicleReference).first<{ id: string }>()
    if (!vehicle) return null
    vehicleId = vehicle.id
  }
  const createdAt = Date.now()
  const id = crypto.randomUUID()
  const reference = await allocateReference(db, 'ENQ', createdAt)
  const preferredAt = Date.parse(input.preferredAt)
  const message = input.kind === 'test_drive' ? 'Test-drive request' : 'Showroom visit request'
  await db.batch([
    db.insert(enquiries).values({
      id, reference, channel: 'website', name: input.name,
      phone: input.phone || null, email: input.email || null,
      message: input.notes ? `${message}: ${input.notes}` : message,
      vehicleId, consentAt: createdAt, createdAt,
    }),
    db.insert(appointmentRequests).values({
      enquiryId: id, kind: input.kind, vehicleId, preferredAt, notes: input.notes || null,
    }),
  ])
  return { reference }
}

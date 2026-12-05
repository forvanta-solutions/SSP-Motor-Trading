import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { appointmentRequests } from '../../../database/schema/appointment-requests'
import { customers } from '../../../database/schema/customers'
import { enquiries } from '../../../database/schema/enquiries'
import { vehicles } from '../../../database/schema/vehicles'
import type { EnquiryDetails } from '../../../shared/types/enquiry-inbox'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event): Promise<EnquiryDetails> => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'enquiryId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid enquiry ID' })
  }

  const enquiry = await db.select({
    id: enquiries.id,
    reference: enquiries.reference,
    channel: enquiries.channel,
    name: enquiries.name,
    phone: enquiries.phone,
    email: enquiries.email,
    message: enquiries.message,
    createdAt: enquiries.createdAt,
    customerReference: customers.reference,
    vehicleReference: vehicles.reference,
    appointmentKind: appointmentRequests.kind,
    appointmentPreferredAt: appointmentRequests.preferredAt,
    appointmentNotes: appointmentRequests.notes,
  }).from(enquiries)
    .leftJoin(customers, eq(customers.id, enquiries.customerId))
    .leftJoin(vehicles, eq(vehicles.id, enquiries.vehicleId))
    .leftJoin(appointmentRequests, eq(appointmentRequests.enquiryId, enquiries.id))
    .where(eq(enquiries.id, id.data))
    .get()

  if (!enquiry) {
    throw createError({ statusCode: 404, statusMessage: 'Enquiry not found' })
  }

  const { appointmentKind, appointmentPreferredAt, appointmentNotes, ...details } = enquiry
  return {
    ...details,
    appointment: appointmentKind && appointmentPreferredAt !== null
      ? { kind: appointmentKind, preferredAt: appointmentPreferredAt, notes: appointmentNotes } : null,
  }
})

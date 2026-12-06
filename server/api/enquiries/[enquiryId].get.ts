import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { appointmentRequests } from '../../../database/schema/appointment-requests'
import { customers } from '../../../database/schema/customers'
import { enquiries } from '../../../database/schema/enquiries'
import { publicImportRequests } from '../../../database/schema/public-import-requests'
import { publicImportRequestConversions } from '../../../database/schema/public-import-request-conversions'
import { vehicleImports } from '../../../database/schema/vehicle-imports'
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
    customerId: customers.id,
    customerName: customers.name,
    vehicleReference: vehicles.reference,
    appointmentKind: appointmentRequests.kind,
    appointmentPreferredAt: appointmentRequests.preferredAt,
    appointmentNotes: appointmentRequests.notes,
    importVehicleRequirements: publicImportRequests.vehicleRequirements,
    convertedImportReference: vehicleImports.reference,
  }).from(enquiries)
    .leftJoin(customers, eq(customers.id, enquiries.customerId))
    .leftJoin(vehicles, eq(vehicles.id, enquiries.vehicleId))
    .leftJoin(appointmentRequests, eq(appointmentRequests.enquiryId, enquiries.id))
    .leftJoin(publicImportRequests, eq(publicImportRequests.enquiryId, enquiries.id))
    .leftJoin(publicImportRequestConversions, eq(publicImportRequestConversions.enquiryId, enquiries.id))
    .leftJoin(vehicleImports, eq(vehicleImports.id, publicImportRequestConversions.importId))
    .where(eq(enquiries.id, id.data))
    .get()

  if (!enquiry) {
    throw createError({ statusCode: 404, statusMessage: 'Enquiry not found' })
  }

  const { appointmentKind, appointmentPreferredAt, appointmentNotes,
    importVehicleRequirements, convertedImportReference, ...details } = enquiry
  return {
    ...details,
    appointment: appointmentKind && appointmentPreferredAt !== null
      ? { kind: appointmentKind, preferredAt: appointmentPreferredAt, notes: appointmentNotes } : null,
    importRequest: importVehicleRequirements
      ? { vehicleRequirements: importVehicleRequirements, convertedImportReference } : null,
  }
})

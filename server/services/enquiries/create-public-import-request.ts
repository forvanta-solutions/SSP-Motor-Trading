import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import { enquiries } from '../../../database/schema/enquiries'
import { publicImportRequests } from '../../../database/schema/public-import-requests'
import type { publicImportRequestSchema } from '../../../shared/validation/public-import-request'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>
type Input = z.output<typeof publicImportRequestSchema>

export async function createPublicImportRequest(db: Database, input: Input) {
  const createdAt = Date.now()
  const id = crypto.randomUUID()
  const reference = await allocateReference(db, 'ENQ', createdAt)
  await db.batch([
    db.insert(enquiries).values({
      id, reference, channel: 'website', name: input.name,
      phone: input.phone || null, email: input.email || null,
      message: input.message, consentAt: createdAt, createdAt,
    }),
    db.insert(publicImportRequests).values({
      enquiryId: id, vehicleRequirements: input.vehicleRequirements,
    }),
  ])
  return { reference }
}

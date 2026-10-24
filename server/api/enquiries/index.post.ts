import { businessAuditEvents } from '../../../database/schema/business-audit-events'
import { enquiries } from '../../../database/schema/enquiries'
import { internalEnquirySchema } from '../../../shared/validation/internal-enquiry'
import { allocateReference } from '../../services/references/allocate-reference'
import { requireLocalRole } from '../../utils/local-role-guard'
import { readAuthJson } from '../../utils/read-auth-json'
import { createValidationError } from '../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const input = internalEnquirySchema.safeParse(await readAuthJson(event))

  if (!input.success) {
    throw createValidationError('enquiries.createInternal', input.error, {
      channel: 'Choose walk-in, phone, or WhatsApp.',
      name: 'Enter a name of up to 150 characters.',
      phone: 'Enter a valid phone number, including the country code for international numbers.',
      email: 'Enter a valid email address.',
      message: 'Enter a message of up to 500 characters.',
    })
  }

  const id = crypto.randomUUID()
  const createdAt = Date.now()
  const reference = await allocateReference(db, 'ENQ', createdAt)

  await db.batch([
    db.insert(enquiries).values({ ...input.data, id, reference, createdAt }),
    db.insert(businessAuditEvents).values({
      id: crypto.randomUUID(),
      entityType: 'enquiry',
      entityId: id,
      action: 'create',
      actorId: session.userId,
      occurredAt: createdAt,
    }),
  ])

  setResponseStatus(event, 201)
  return { id, reference }
})

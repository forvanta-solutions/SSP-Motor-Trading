import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import { businessAuditEvents } from '../../../database/schema/business-audit-events'
import { customers } from '../../../database/schema/customers'
import type { customerIdentitySchema } from '../../../shared/validation/customer-identity'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>
type CustomerIdentity = z.output<typeof customerIdentitySchema>

/** The caller must authorize registration and parse the input with customerIdentitySchema. */
export async function registerCustomer(db: Database, actorId: string, identity: CustomerIdentity) {
  const occurredAt = Date.now()
  const reference = await allocateReference(db, 'CUS', occurredAt)
  const id = crypto.randomUUID()

  await db.batch([
    db.insert(customers).values({ ...identity, id, reference }),
    db.insert(businessAuditEvents).values({
      id: crypto.randomUUID(),
      entityType: 'customer',
      entityId: id,
      action: 'register',
      actorId,
      occurredAt,
    }),
  ])

  return { id, reference }
}

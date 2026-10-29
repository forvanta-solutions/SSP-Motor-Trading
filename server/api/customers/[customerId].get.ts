import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { customers } from '../../../database/schema/customers'
import type { CustomerDetails } from '../../../shared/types/customer-details'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event): Promise<CustomerDetails> => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'customerId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid customer ID' })
  }

  const customer = await db.select({
    reference: customers.reference,
    name: customers.name,
    phone: customers.phone,
    email: customers.email,
    address: customers.address,
    version: customers.version,
    archived: sql<boolean>`${customers.archivedAt} IS NOT NULL`.mapWith(Boolean),
  }).from(customers).where(eq(customers.id, id.data)).get()

  if (!customer) {
    throw createError({ statusCode: 404, statusMessage: 'Customer not found' })
  }

  return customer
})

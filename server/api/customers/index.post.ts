import { customerIdentitySchema } from '../../../shared/validation/customer-identity'
import { registerCustomer } from '../../services/customers/register-customer'
import { requireLocalRole } from '../../utils/local-role-guard'
import { readAuthJson } from '../../utils/read-auth-json'
import { createValidationError } from '../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const input = customerIdentitySchema.safeParse(await readAuthJson(event))

  if (!input.success) {
    throw createValidationError('customers.register', input.error, {
      name: 'Enter a name of up to 150 characters.',
      phone: 'Enter a Sri Lankan phone number or include the international country code.',
      email: 'Enter a valid email address.',
      identityType: 'Select NIC or passport.',
      identityNumber: 'Enter an identity number of up to 64 characters.',
      address: 'Enter an address of up to 500 characters.',
    })
  }

  const customer = await registerCustomer(db, session.userId, input.data).catch((error: unknown) => {
    let cause = error
    while (cause instanceof Error) {
      if (/UNIQUE constraint failed:\s*(?:customers\.phone|index ['"]customers_(?:email|identity)_unique['"])(?![\w.])/i.test(cause.message)) {
        throw createError({
          statusCode: 409,
          statusMessage: 'Customer already exists',
          data: { code: 'CUSTOMER_ALREADY_EXISTS', message: 'Find and link the existing customer.' },
        })
      }
      cause = cause.cause
    }

    const correlationId = crypto.randomUUID()
    console.error('Customer registration failed', { correlationId })
    throw createError({
      statusCode: 500,
      statusMessage: 'Customer registration failed',
      data: { correlationId },
    })
  })

  setResponseStatus(event, 201)
  return customer
})

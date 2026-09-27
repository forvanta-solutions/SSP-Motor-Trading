import { hashPassword, verifyPassword } from '../../services/auth/password'

export default defineEventHandler(async (event) => {
  if (event.context.cloudflare?.env?.ENABLE_PASSWORD_HASH_CHECK !== 'true') {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  const password = 'synthetic diagnostic password'
  const firstHash = await hashPassword(password)
  const secondHash = await hashPassword(password)

  return {
    matchingInput: await verifyPassword(password, firstHash),
    wrongInputRejected: !(await verifyPassword('another synthetic password', firstHash)),
    malformedHashRejected: !(await verifyPassword(password, 'invalid')),
    differentSalts: firstHash.split('$')[1] !== secondHash.split('$')[1],
  }
})

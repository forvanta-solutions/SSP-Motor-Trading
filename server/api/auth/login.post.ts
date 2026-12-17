import { signInSchema } from '../../../shared/validation/sign-in'
import { signIn } from '../../services/auth/sign-in'
import { importTotpEncryptionKey } from '../../services/auth/totp-secret'
import { getLocalSessionContext, sessionCookieName, sessionCookieOptions } from '../../utils/local-session-request'
import { accountKey, clientIpKey } from '../../utils/client-rate-limit-key'
import { readAuthJson } from '../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, env } = getLocalSessionContext(event)

  if (!env.LOCAL_LOGIN_LIMIT || !env.LOGIN_IP_LIMIT
    || !env.TOTP_ENCRYPTION_KEY || !/^[0-9a-f]{64}$/i.test(env.TOTP_ENCRYPTION_KEY)) {
    throw createError({ statusCode: 503, statusMessage: 'Sign-in unavailable' })
  }

  // Limit each client address and each account separately so no caller can lock out everyone.
  const ipLimit = await env.LOGIN_IP_LIMIT.limit({ key: clientIpKey(event, 'login') })

  if (!ipLimit.success) {
    throw createError({ statusCode: 429, statusMessage: 'Too many sign-in attempts' })
  }

  const parsed = signInSchema.safeParse(await readAuthJson(event))

  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid sign-in request' })
  }

  const accountLimit = await env.LOCAL_LOGIN_LIMIT.limit({ key: accountKey('login', parsed.data.username) })

  if (!accountLimit.success) {
    throw createError({ statusCode: 429, statusMessage: 'Too many sign-in attempts' })
  }

  const key = await importTotpEncryptionKey(env.TOTP_ENCRYPTION_KEY)
  const session = await signIn(db, parsed.data, key)

  if (!session) {
    console.warn('Local sign-in rejected')
    throw createError({ statusCode: 401, statusMessage: 'Sign-in failed' })
  }

  setCookie(event, sessionCookieName, session.token, {
    ...sessionCookieOptions,
    expires: new Date(session.expiresAt),
  })
  setResponseStatus(event, 204)
  return null
})

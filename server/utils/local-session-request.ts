import { drizzle } from 'drizzle-orm/d1'
import type { H3Event } from 'h3'

export const sessionCookieName = '__Host-ssp-session'
export const sessionCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  path: '/',
} as const

interface LocalSessionEnv {
  ENABLE_LOCAL_SESSIONS?: string
  LOCAL_SESSION_ORIGIN?: string
  TOTP_ENCRYPTION_KEY?: string
  DB?: Parameters<typeof drizzle>[0]
  LOCAL_LOGIN_LIMIT?: {
    limit: (input: { key: string }) => Promise<{ success: boolean }>
  }
}

export function getLocalSessionContext(event: H3Event) {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  const env = event.context.cloudflare?.env as LocalSessionEnv | undefined

  if (env?.ENABLE_LOCAL_SESSIONS !== 'true') {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  if (!env.DB || !env.LOCAL_SESSION_ORIGIN) {
    throw createError({ statusCode: 503, statusMessage: 'Local sessions unavailable' })
  }

  if (event.method === 'POST' && getHeader(event, 'origin') !== env.LOCAL_SESSION_ORIGIN) {
    throw createError({ statusCode: 403, statusMessage: 'Invalid request origin' })
  }

  return { db: drizzle(env.DB), env }
}

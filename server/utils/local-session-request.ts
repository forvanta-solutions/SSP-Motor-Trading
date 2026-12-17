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
  ENABLE_AUTH_SESSIONS?: string
  AUTH_APP_ORIGIN?: string
  TOTP_ENCRYPTION_KEY?: string
  DB?: Parameters<typeof drizzle>[0]
  LOCAL_LOGIN_LIMIT?: {
    limit: (input: { key: string }) => Promise<{ success: boolean }>
  }
  LOGIN_IP_LIMIT?: {
    limit: (input: { key: string }) => Promise<{ success: boolean }>
  }
}

export function resolveSessionOrigin(env: LocalSessionEnv): string | null {
  if (env.ENABLE_AUTH_SESSIONS === 'true') {
    const configured = env.AUTH_APP_ORIGIN

    if (!configured) return null

    try {
      const url = new URL(configured)
      if (url.protocol !== 'https:' || url.origin !== configured
        || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
        return null
      }
      return url.origin
    } catch {
      return null
    }
  }

  return env.ENABLE_LOCAL_SESSIONS === 'true' ? env.LOCAL_SESSION_ORIGIN || null : null
}

export function getLocalSessionContext(event: H3Event) {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  const env = event.context.cloudflare?.env as LocalSessionEnv | undefined

  if (env?.ENABLE_LOCAL_SESSIONS !== 'true' && env?.ENABLE_AUTH_SESSIONS !== 'true') {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  const origin = resolveSessionOrigin(env)

  if (!env.DB || !origin) {
    throw createError({ statusCode: 503, statusMessage: 'Sessions unavailable' })
  }

  if (event.method === 'POST' && getHeader(event, 'origin') !== origin) {
    throw createError({ statusCode: 403, statusMessage: 'Invalid request origin' })
  }

  return { db: drizzle(env.DB), env }
}

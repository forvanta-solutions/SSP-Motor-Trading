import type { H3Event } from 'h3'
import type { D1Database } from '@cloudflare/workers-types'

export function getDB(event: H3Event): D1Database {
  const db = event.context.cloudflare?.env?.DB as
    | D1Database
    | undefined

  if (!db) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Database connection unavailable'
    })
  }

  return db
}
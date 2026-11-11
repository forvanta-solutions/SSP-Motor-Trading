import type { H3Event } from 'h3'
import { createError, getHeader, readBody } from 'h3'

export async function readAuthJson(event: H3Event, maxBytes = 4096): Promise<unknown> {
  const contentType = getHeader(event, 'content-type')?.split(';')[0]?.trim().toLowerCase()

  if (contentType !== 'application/json') {
    throw createError({ statusCode: 415, statusMessage: 'Expected application/json' })
  }

  const length = getHeader(event, 'content-length')

  if (length === undefined) {
    throw createError({ statusCode: 411, statusMessage: 'Content-Length required' })
  }

  if (!/^\d+$/.test(length) || Number(length) > maxBytes) {
    throw createError({ statusCode: 413, statusMessage: 'Request body too large' })
  }

  return await readBody(event).catch(() => {
    throw createError({ statusCode: 400, statusMessage: 'Invalid JSON request' })
  })
}

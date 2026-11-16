import type { H3Event } from 'h3'
import { createError, getHeader, readRawBody } from 'h3'

const maxBytes = 5_000_000

export async function readPrivatePdf(event: H3Event) {
  if (getHeader(event, 'content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/pdf') {
    throw createError({ statusCode: 415, statusMessage: 'Expected an application/pdf body' })
  }
  const length = getHeader(event, 'content-length')
  if (length === undefined) {
    throw createError({ statusCode: 411, statusMessage: 'Content-Length required' })
  }
  if (!/^\d+$/.test(length) || Number(length) > maxBytes) {
    throw createError({ statusCode: 413, statusMessage: 'Agreement exceeds 5 MB' })
  }
  const bytes = await readRawBody(event, false)
  if (!bytes || bytes.length > maxBytes || bytes.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw createError({ statusCode: 400, statusMessage: 'Provide a PDF of up to 5 MB' })
  }
  return bytes
}

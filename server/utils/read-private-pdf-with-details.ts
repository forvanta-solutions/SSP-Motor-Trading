import type { H3Event } from 'h3'
import { createError, getHeader, readMultipartFormData } from 'h3'

const maxEvidenceBytes = 5_000_000
const maxDetailsBytes = 4096

export async function readPrivatePdfWithDetails(event: H3Event) {
  if (!getHeader(event, 'content-type')?.toLowerCase().startsWith('multipart/form-data;')) {
    throw createError({ statusCode: 415, statusMessage: 'Expected multipart details and PDF evidence' })
  }
  const length = getHeader(event, 'content-length')
  if (length === undefined) throw createError({ statusCode: 411, statusMessage: 'Content-Length required' })
  if (!/^\d+$/.test(length) || Number(length) > maxEvidenceBytes + maxDetailsBytes + 8192) {
    throw createError({ statusCode: 413, statusMessage: 'Evidence upload is too large' })
  }

  const parts = await readMultipartFormData(event)
  const details = parts?.find(part => part.name === 'details')
  const evidence = parts?.find(part => part.name === 'evidence')
  if (parts?.length !== 2 || !details || details.data.length > maxDetailsBytes || !evidence
    || evidence.type !== 'application/pdf' || evidence.data.length > maxEvidenceBytes
    || evidence.data.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw createError({ statusCode: 400, statusMessage: 'Provide details and PDF evidence up to 5 MB' })
  }
  try {
    const parsed: unknown = JSON.parse(details.data.toString('utf8'))
    return { details: parsed, evidence: evidence.data }
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Invalid upload details' })
  }
}

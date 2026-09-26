async function deriveTestHash(password: string, salt: Uint8Array<ArrayBuffer>) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )

  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600_000 },
    key,
    256,
  )

  return new Uint8Array(bits)
}

export default defineEventHandler(async (event) => {
  const env = event.context.cloudflare?.env

  if (env?.ENABLE_PASSWORD_HASH_CHECK !== 'true') {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  const salt = crypto.getRandomValues(new Uint8Array(16))
  const original = await deriveTestHash('synthetic diagnostic password', salt)
  const same = await deriveTestHash('synthetic diagnostic password', salt)
  const different = await deriveTestHash('another synthetic password', salt)

  return {
    matchingInput: original.every((byte, index) => byte === same[index]),
    differentInput: original.some((byte, index) => byte !== different[index]),
  }
})

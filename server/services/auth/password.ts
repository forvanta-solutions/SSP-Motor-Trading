import { Buffer } from 'node:buffer'
import { timingSafeEqual } from 'node:crypto'

const legacyFormat = 'pbkdf2-sha256-v1'
const chainedFormat = 'pbkdf2-sha256-v2'
// v3 stores its own iteration count, so the work factor can be raised later without
// breaking existing passwords: older hashes keep verifying at the count they were made with.
const format = 'pbkdf2-sha256-v3'
const iterationsPerRound = 100_000
const rounds = 6
const maxSingleCallIterations = 100_000

// Owner decision (Dec 2026): run on the Cloudflare Workers Free plan, which allows about 10 ms
// of CPU per request. 20,000 PBKDF2-SHA256 iterations fits that budget but is far below the
// OWASP-recommended 600,000. To restore full strength after moving to Workers Paid, raise this
// to 100,000 (the WebCrypto per-call maximum) or switch new hashes back to the chained v2 format.
export const passwordHashIterations = 20_000

async function deriveRound(input: Uint8Array<ArrayBuffer>, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const key = await crypto.subtle.importKey(
    'raw',
    input,
    'PBKDF2',
    false,
    ['deriveBits'],
  )

  return crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    256,
  )
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, version: string, iterations: number) {
  let input = new TextEncoder().encode(password)

  if (version === format) {
    return new Uint8Array(await deriveRound(input, salt, iterations))
  }

  if (version === legacyFormat) {
    return new Uint8Array(await deriveRound(input, salt, 600_000))
  }

  for (let round = 0; round < rounds; round++) {
    // Separate each round so Workers' 100,000-iteration WebCrypto limit is respected.
    const roundSalt = Uint8Array.from([...salt, round])
    input = new Uint8Array(await deriveRound(input, roundSalt, iterationsPerRound))
  }

  return input
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await deriveKey(password, salt, format, passwordHashIterations)

  return `${format}$${passwordHashIterations}$${Buffer.from(salt).toString('hex')}$${Buffer.from(key).toString('hex')}`
}

function parseHash(encodedHash: string) {
  const parts = encodedHash.split('$')

  if (parts[0] === format) {
    const [, iterationText, saltHex, keyHex, extra] = parts
    if (!iterationText || !/^[1-9]\d{3,5}$/.test(iterationText)) return null
    const iterations = Number(iterationText)
    if (iterations > maxSingleCallIterations) return null
    return { version: format, iterations, saltHex, keyHex, extra }
  }

  const [version, saltHex, keyHex, extra] = parts
  if (version !== chainedFormat && version !== legacyFormat) return null
  return { version, iterations: 0, saltHex, keyHex, extra }
}

export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
  const parsed = parseHash(encodedHash)
  if (!parsed) return false
  const { version, iterations, saltHex, keyHex, extra } = parsed

  if (extra !== undefined
    || !saltHex || !/^[0-9a-f]{32}$/.test(saltHex)
    || !keyHex || !/^[0-9a-f]{64}$/.test(keyHex)) {
    return false
  }

  const salt = Uint8Array.from(Buffer.from(saltHex, 'hex'))
  const actual = await deriveKey(password, salt, version, iterations)

  return timingSafeEqual(Buffer.from(actual), Buffer.from(keyHex, 'hex'))
}

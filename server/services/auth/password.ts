import { Buffer } from 'node:buffer'
import { timingSafeEqual } from 'node:crypto'

const legacyFormat = 'pbkdf2-sha256-v1'
const chainedFormat = 'pbkdf2-sha256-v2'
const format = 'pbkdf2-sha256-v3'
const iterationsPerRound = 100_000
const rounds = 6
// Owner's choice: a light work factor so sign-in fits the Workers Free plan's 10 ms CPU limit.
// shortcut: far below OWASP's 600,000; raise it under a new format once the site moves to Workers Paid.
const freePlanIterations = 20_000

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

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, version: string) {
  let input = new TextEncoder().encode(password)

  if (version === legacyFormat) {
    return new Uint8Array(await deriveRound(input, salt, 600_000))
  }

  if (version === format) {
    return new Uint8Array(await deriveRound(input, salt, freePlanIterations))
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
  const key = await deriveKey(password, salt, format)

  return `${format}$${Buffer.from(salt).toString('hex')}$${Buffer.from(key).toString('hex')}`
}

export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
  const [version, saltHex, keyHex, extra] = encodedHash.split('$')

  if ((version !== format && version !== chainedFormat && version !== legacyFormat) || extra !== undefined
    || !saltHex || !/^[0-9a-f]{32}$/.test(saltHex)
    || !keyHex || !/^[0-9a-f]{64}$/.test(keyHex)) {
    return false
  }

  const salt = Uint8Array.from(Buffer.from(saltHex, 'hex'))
  const actual = await deriveKey(password, salt, version)

  return timingSafeEqual(Buffer.from(actual), Buffer.from(keyHex, 'hex'))
}

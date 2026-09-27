import { Buffer } from 'node:buffer'
import { timingSafeEqual } from 'node:crypto'

const format = 'pbkdf2-sha256-v1'
const iterations = 600_000

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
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

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await deriveKey(password, salt)

  return `${format}$${Buffer.from(salt).toString('hex')}$${Buffer.from(key).toString('hex')}`
}

export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
  const [version, saltHex, keyHex, extra] = encodedHash.split('$')

  if (version !== format || extra !== undefined
    || !saltHex || !/^[0-9a-f]{32}$/.test(saltHex)
    || !keyHex || !/^[0-9a-f]{64}$/.test(keyHex)) {
    return false
  }

  const salt = Uint8Array.from(Buffer.from(saltHex, 'hex'))
  const actual = await deriveKey(password, salt)

  return timingSafeEqual(Buffer.from(actual), Buffer.from(keyHex, 'hex'))
}

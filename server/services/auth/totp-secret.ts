import { Buffer } from 'node:buffer'

const version = 'v1'
const secretBytes = 20
const encoder = new TextEncoder()

export function createTotpSecret(): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(secretBytes))
}

export async function importTotpEncryptionKey(keyHex: string): Promise<CryptoKey> {
  if (!/^[0-9a-f]{64}$/i.test(keyHex)) {
    throw new Error('TOTP encryption key must be 32 bytes encoded as hex')
  }

  return crypto.subtle.importKey(
    'raw',
    Uint8Array.from(Buffer.from(keyHex, 'hex')),
    'AES-GCM',
    false,
    ['encrypt', 'decrypt'],
  )
}

function encryptionOptions(userId: string, iv: Uint8Array<ArrayBuffer>): AesGcmParams {
  return {
    name: 'AES-GCM',
    iv,
    additionalData: encoder.encode(`ssp:totp:${version}:${userId}`),
    tagLength: 128,
  }
}

export async function encryptTotpSecret(
  key: CryptoKey,
  userId: string,
  secret: Uint8Array<ArrayBuffer>,
): Promise<string> {
  if (secret.byteLength !== secretBytes) {
    throw new Error('TOTP secret must be 20 bytes')
  }

  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt(encryptionOptions(userId, iv), key, secret)

  return `${version}$${Buffer.from(iv).toString('hex')}$${Buffer.from(encrypted).toString('hex')}`
}

export async function decryptTotpSecret(
  key: CryptoKey,
  userId: string,
  stored: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const [storedVersion, ivHex, ciphertextHex, extra] = stored.split('$')

  if (storedVersion !== version || extra !== undefined
    || !ivHex || !/^[0-9a-f]{24}$/.test(ivHex)
    || !ciphertextHex || !/^[0-9a-f]{72}$/.test(ciphertextHex)) {
    throw new Error('Invalid encrypted TOTP secret')
  }

  const iv = Uint8Array.from(Buffer.from(ivHex, 'hex'))
  const ciphertext = Uint8Array.from(Buffer.from(ciphertextHex, 'hex'))
  const decrypted = await crypto.subtle.decrypt(encryptionOptions(userId, iv), key, ciphertext)

  return new Uint8Array(decrypted)
}

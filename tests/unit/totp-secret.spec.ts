import { describe, expect, it } from 'vitest'
import {
  createTotpSecret,
  decryptTotpSecret,
  encryptTotpSecret,
  importTotpEncryptionKey,
} from '../../server/services/auth/totp-secret'

const testKeyHex = 'ab'.repeat(32)

describe('TOTP secret protection', () => {
  it('generates a secret and decrypts it for the same account', async () => {
    const secret = createTotpSecret()
    const key = await importTotpEncryptionKey(testKeyHex)
    const stored = await encryptTotpSecret(key, 'user-a', secret)

    expect(secret).toHaveLength(20)
    await expect(decryptTotpSecret(key, 'user-a', stored)).resolves.toEqual(secret)
    await expect(encryptTotpSecret(key, 'user-a', secret)).resolves.not.toBe(stored)
  })

  it('rejects a different account, a different key, and tampered ciphertext', async () => {
    const key = await importTotpEncryptionKey(testKeyHex)
    const otherKey = await importTotpEncryptionKey('cd'.repeat(32))
    const stored = await encryptTotpSecret(key, 'user-a', createTotpSecret())
    const tampered = stored.slice(0, -1) + (stored.endsWith('0') ? '1' : '0')

    await expect(decryptTotpSecret(key, 'user-b', stored)).rejects.toThrow()
    await expect(decryptTotpSecret(otherKey, 'user-a', stored)).rejects.toThrow()
    await expect(decryptTotpSecret(key, 'user-a', tampered)).rejects.toThrow()
  })

  it('rejects invalid key and stored formats', async () => {
    const key = await importTotpEncryptionKey(testKeyHex)

    await expect(importTotpEncryptionKey('ab'.repeat(16))).rejects.toThrow()
    await expect(decryptTotpSecret(key, 'user-a', 'invalid')).rejects.toThrow()
  })
})

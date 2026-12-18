import { pbkdf2Sync } from 'node:crypto'
import { expect, it } from 'vitest'
import { hashPassword, verifyPassword } from '../../server/services/auth/password'

it('creates and verifies Worker-compatible password hashes', async () => {
  const password = 'synthetic staging password'
  const hash = await hashPassword(password)

  expect(hash).toMatch(/^pbkdf2-sha256-v3\$20000\$[0-9a-f]{32}\$[0-9a-f]{64}$/)
  expect(await verifyPassword(password, hash)).toBe(true)
  expect(await verifyPassword('different synthetic password', hash)).toBe(false)
})

it('recognizes existing v1 hashes', async () => {
  const password = 'synthetic legacy password'
  const salt = Buffer.alloc(16, 7)
  const key = pbkdf2Sync(password, salt, 600_000, 32, 'sha256')
  const hash = `pbkdf2-sha256-v1$${salt.toString('hex')}$${key.toString('hex')}`

  expect(await verifyPassword(password, hash)).toBe(true)
  expect(await verifyPassword('different synthetic password', hash)).toBe(false)
})

it('verifies v3 hashes at the iteration count stored in the hash', async () => {
  const password = 'synthetic v3 password'
  const salt = Buffer.alloc(16, 9)
  const key = pbkdf2Sync(password, salt, 20_000, 32, 'sha256')
  const hash = `pbkdf2-sha256-v3$20000$${salt.toString('hex')}$${key.toString('hex')}`

  expect(await verifyPassword(password, hash)).toBe(true)
  expect(await verifyPassword('different synthetic password', hash)).toBe(false)
  expect(await verifyPassword(password, hash.replace('$20000$', '$10000$'))).toBe(false)
})

it('keeps verifying existing chained v2 hashes', async () => {
  const password = 'synthetic chained password'
  const salt = Buffer.alloc(16, 3)
  let input: Buffer = Buffer.from(password)
  for (let round = 0; round < 6; round++) {
    input = pbkdf2Sync(input, Buffer.concat([salt, Buffer.from([round])]), 100_000, 32, 'sha256')
  }
  const hash = `pbkdf2-sha256-v2$${salt.toString('hex')}$${input.toString('hex')}`

  expect(await verifyPassword(password, hash)).toBe(true)
})

it('rejects v3 hashes with missing or out-of-range iteration counts', async () => {
  const salt = '0'.repeat(32)
  const key = '0'.repeat(64)
  for (const iterations of ['', '0', '999', '100001', '1e5', '0100000']) {
    expect(await verifyPassword('x', `pbkdf2-sha256-v3$${iterations}$${salt}$${key}`)).toBe(false)
  }
  expect(await verifyPassword('x', `pbkdf2-sha256-v3$10000$${salt}$${key}$extra`)).toBe(false)
})

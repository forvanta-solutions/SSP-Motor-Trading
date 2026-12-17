import { pbkdf2Sync } from 'node:crypto'
import { expect, it } from 'vitest'
import { hashPassword, verifyPassword } from '../../server/services/auth/password'

it('creates and verifies Worker-compatible password hashes', async () => {
  const password = 'synthetic staging password'
  const hash = await hashPassword(password)

  expect(hash).toMatch(/^pbkdf2-sha256-v2\$[0-9a-f]{32}\$[0-9a-f]{64}$/)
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

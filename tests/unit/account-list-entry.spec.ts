import { expect, it } from 'vitest'
import { toAccountListEntry } from '../../server/services/auth/account-list-entry'

const account = {
  id: 'test-account',
  name: 'Synthetic staff',
  username: 'test-staff',
  role: 'staff',
  email: 'staff@example.test',
  phone: '0000000000',
  passwordHash: 'synthetic-hash',
  activatedAt: 100,
  disabledAt: null,
}

it('returns only the approved fields even if the source contains a full user row', () => {
  expect(toAccountListEntry(account)).toEqual({
    id: account.id,
    name: account.name,
    username: account.username,
    role: account.role,
    status: 'active',
    isTestAccount: true,
  })
})

it('shows pending and disabled states without exposing timestamps', () => {
  expect(toAccountListEntry({ ...account, activatedAt: null }).status).toBe('pending')
  expect(toAccountListEntry({ ...account, disabledAt: 200 }).status).toBe('disabled')
})

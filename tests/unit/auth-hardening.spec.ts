import { describe, expect, it } from 'vitest'
import type { H3Event } from 'h3'
import { accountKey, clientIpKey } from '../../server/utils/client-rate-limit-key'
import { isInvitationEmailAllowed } from '../../server/utils/invitation-email-policy'

function eventFromIp(ip?: string) {
  const headers = new Headers(ip ? { 'cf-connecting-ip': ip } : {})
  return { node: { req: { headers: Object.fromEntries(headers) } }, headers } as unknown as H3Event
}

describe('rate-limit keys', () => {
  it('scopes keys to the client address', () => {
    expect(clientIpKey(eventFromIp('203.0.113.5'), 'login')).toBe('login:ip:203.0.113.5')
    expect(clientIpKey(eventFromIp('198.51.100.7'), 'login')).not.toBe(clientIpKey(eventFromIp('203.0.113.5'), 'login'))
  })

  it('scopes account keys case-insensitively', () => {
    expect(accountKey('login', ' Staff.One ')).toBe(accountKey('login', 'staff.one'))
    expect(accountKey('login', 'staff.one')).not.toBe(accountKey('login', 'staff.two'))
  })
})

describe('invitation email policy', () => {
  it('allows real addresses when synthetic-only mode is off', () => {
    expect(isInvitationEmailAllowed({}, 'manager@sspmotors.lk')).toBe(true)
    expect(isInvitationEmailAllowed(undefined, 'manager@sspmotors.lk')).toBe(true)
  })

  it('keeps local and staging to synthetic accounts', () => {
    const env = { SYNTHETIC_ACCOUNTS_ONLY: 'true' }
    expect(isInvitationEmailAllowed(env, 'manager@sspmotors.lk')).toBe(false)
    expect(isInvitationEmailAllowed(env, 'manager@example.test')).toBe(true)
  })
})

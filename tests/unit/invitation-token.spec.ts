import { describe, expect, it } from 'vitest'
import {
  createInvitationToken,
  digestInvitationToken,
} from '../../server/services/auth/invitation-token'

describe('invitation tokens', () => {
  it('creates a digest and expires exactly 24 hours after issuance', async () => {
    const createdAt = Date.UTC(2026, 11, 8, 0, 0, 0)
    const invitation = await createInvitationToken(createdAt)

    expect(invitation.token).toMatch(/^[0-9a-f]{64}$/)
    expect(invitation.tokenDigest).not.toBe(invitation.token)
    expect(await digestInvitationToken(invitation.token)).toBe(invitation.tokenDigest)
    expect(invitation.createdAt).toBe(createdAt)
    expect(invitation.expiresAt).toBe(Date.UTC(2026, 11, 9, 0, 0, 0))
  })

  it('generates different tokens for separate invitations', async () => {
    const first = await createInvitationToken()
    const second = await createInvitationToken()

    expect(first.token).not.toBe(second.token)
  })
})

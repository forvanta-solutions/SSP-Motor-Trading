import { describe, expect, it } from 'vitest'
import { buildInvitationEmail } from '../../server/services/auth/invitation-email'

const input = {
  appOrigin: 'https://ssp.example.test',
  senderEmail: 'accounts@example.test',
  recipientEmail: 'invitee@example.test',
  token: 'ab'.repeat(32),
}

describe('invitation email', () => {
  it('addresses the invitee and puts the token in the activation link fragment', () => {
    const message = buildInvitationEmail(input)

    expect(message.sender.email).toBe(input.senderEmail)
    expect(message.to).toEqual([{ email: input.recipientEmail }])
    expect(message.textContent)
      .toContain(`https://ssp.example.test/activate-invitation#token=${input.token}`)
    expect(message.htmlContent)
      .toContain(`href="https://ssp.example.test/activate-invitation#token=${input.token}"`)
    expect(message.textContent).toContain('expires 24 hours after the invitation was issued')
  })

  it.each([
    'http://ssp.example.test',
    'https://user:pass@ssp.example.test',
    'https://ssp.example.test/redirect',
    'https://ssp.example.test/?next=https://other.example.test',
  ])('rejects an invalid application origin: %s', (appOrigin) => {
    expect(() => buildInvitationEmail({ ...input, appOrigin })).toThrow()
  })

  it('rejects malformed tokens', () => {
    expect(() => buildInvitationEmail({ ...input, token: 'invalid' })).toThrow()
  })
})

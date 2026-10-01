import { buildAuthEmailLink, getAuthEmailOrigin } from './auth-email-link'

interface InvitationEmailInput {
  appOrigin: string
  senderEmail: string
  recipientEmail: string
  token: string
}

export function buildInvitationEmail(input: InvitationEmailInput) {
  const origin = getAuthEmailOrigin(input.appOrigin)
  const link = buildAuthEmailLink(origin, '/activate-invitation', input.token)

  return {
    sender: { email: input.senderEmail, name: 'SSP Motor Trading' },
    to: [{ email: input.recipientEmail }],
    subject: 'Activate your SSP Motor Trading account',
    htmlContent: [
      '<p>You have been invited to SSP Motor Trading.</p>',
      `<p><a href="${link.htmlHref}">Set your password</a></p>`,
      '<p>This link can be used once and expires 24 hours after the invitation was issued.</p>',
      '<p>If you were not expecting this invitation, contact your Admin.</p>',
    ].join(''),
    textContent: [
      'You have been invited to SSP Motor Trading.',
      '',
      'Open this link to set your password:',
      link.href,
      '',
      'This link can be used once and expires 24 hours after the invitation was issued.',
      'If you were not expecting this invitation, contact your Admin.',
    ].join('\n'),
  }
}

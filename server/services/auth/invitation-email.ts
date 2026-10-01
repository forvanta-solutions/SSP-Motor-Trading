interface InvitationEmailInput {
  appOrigin: string
  senderEmail: string
  recipientEmail: string
  token: string
}

export function getInvitationAppOrigin(appOrigin: string): URL {
  const origin = new URL(appOrigin)

  if (origin.protocol !== 'https:' || origin.username || origin.password
    || origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('Invitation email requires a configured HTTPS origin')
  }

  return origin
}

export function buildInvitationEmail(input: InvitationEmailInput) {
  const origin = getInvitationAppOrigin(input.appOrigin)

  if (!/^[0-9a-f]{64}$/.test(input.token)) {
    throw new Error('Invitation token format is invalid')
  }

  const link = new URL('/activate-invitation', origin)
  link.hash = `token=${input.token}`
  const htmlLink = link.href.replaceAll('&', '&amp;').replaceAll('"', '&quot;')

  return {
    sender: { email: input.senderEmail, name: 'SSP Motor Trading' },
    to: [{ email: input.recipientEmail }],
    subject: 'Activate your SSP Motor Trading account',
    htmlContent: [
      '<p>You have been invited to SSP Motor Trading.</p>',
      `<p><a href="${htmlLink}">Set your password</a></p>`,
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

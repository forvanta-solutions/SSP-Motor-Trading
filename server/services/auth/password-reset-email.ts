import { buildAuthEmailLink, getAuthEmailOrigin } from './auth-email-link'
import { sendBrevoEmail } from './send-brevo-email'

interface PasswordResetEmailConfig {
  appOrigin: string
  senderEmail: string
  apiKey: string
}

/** Creates the delivery callback used by the password-reset request service. */
export function createPasswordResetDelivery(config: PasswordResetEmailConfig, send: typeof fetch = globalThis.fetch) {
  const origin = getAuthEmailOrigin(config.appOrigin)

  return async (email: string, token: string): Promise<string> => {
    const link = buildAuthEmailLink(origin, '/reset-password', token)
    const expiry = 'This link can be used once and expires one hour after it was issued.'
    const ignore = 'If you did not request a password reset, you can ignore this message.'

    return sendBrevoEmail(config.apiKey, {
      sender: { email: config.senderEmail, name: 'SSP Motor Trading' },
      to: [{ email }],
      subject: 'Reset your SSP Motor Trading password',
      htmlContent: `<p><a href="${link.htmlHref}">Reset your password</a></p><p>${expiry}</p><p>${ignore}</p>`,
      textContent: ['Open this link to reset your password:', link.href, '', expiry, ignore].join('\n'),
    }, send)
  }
}

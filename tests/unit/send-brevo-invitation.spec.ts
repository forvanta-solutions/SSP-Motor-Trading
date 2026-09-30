import { describe, expect, it, vi } from 'vitest'
import { buildInvitationEmail } from '../../server/services/auth/invitation-email'
import { sendBrevoInvitation } from '../../server/services/auth/send-brevo-invitation'

const apiKey = 'synthetic-api-key'
const message = buildInvitationEmail({
  appOrigin: 'https://ssp.example.test',
  senderEmail: 'accounts@example.test',
  recipientEmail: 'staff@example.test',
  token: 'ab'.repeat(32),
})

describe('Brevo invitation transport', () => {
  it('posts the email once and returns the acceptance ID', async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ messageId: 'synthetic-message-id' }, { status: 201 }),
    )

    await expect(sendBrevoInvitation(apiKey, message, send)).resolves.toBe('synthetic-message-id')
    expect(send).toHaveBeenCalledTimes(1)
    expect(send).toHaveBeenCalledWith('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(message),
      redirect: 'error',
      signal: expect.any(AbortSignal),
    })
  })

  it('rejects missing credentials without making a request', async () => {
    const send = vi.fn<typeof fetch>()

    await expect(sendBrevoInvitation(' ', message, send)).rejects.toThrow('Brevo credentials are missing')
    expect(send).not.toHaveBeenCalled()
  })

  it('reports only the HTTP status for a rejected request', async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ message: JSON.stringify(message) }, { status: 429 }),
    )

    await expect(sendBrevoInvitation(apiKey, message, send)).rejects.toThrow(
      /^Brevo returned HTTP 429 for the invitation request$/,
    )
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('reports an unconfirmed request without retrying on network failure', async () => {
    const send = vi.fn<typeof fetch>().mockRejectedValue(new Error(apiKey))

    await expect(sendBrevoInvitation(apiKey, message, send)).rejects.toThrow(
      /^Brevo request failed before acceptance could be confirmed$/,
    )
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('rejects an accepted response with no message ID', async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json({}, { status: 201 }))

    await expect(sendBrevoInvitation(apiKey, message, send))
      .rejects.toThrow('Brevo response did not include an acceptance ID')
  })
})

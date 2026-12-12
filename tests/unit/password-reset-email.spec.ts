import { describe, expect, it, vi } from 'vitest'
import { createPasswordResetDelivery } from '../../server/services/auth/password-reset-email'

const config = {
  appOrigin: 'https://ssp.example.test',
  senderEmail: 'accounts@example.test',
  apiKey: 'synthetic-api-key',
}

describe('password reset email', () => {
  it('sends the one-hour reset link only to the supplied account address', async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ messageId: 'synthetic-receipt' }, { status: 201 }),
    )
    const token = 'ab'.repeat(32)
    const deliver = createPasswordResetDelivery(config, send)

    await expect(deliver('staff@example.test', token)).resolves.toBe('synthetic-receipt')
    expect(send).toHaveBeenCalledTimes(1)
    const body = send.mock.calls[0]?.[1]?.body
    const link = `https://ssp.example.test/reset-password#token=${token}`

    expect(typeof body === 'string' ? JSON.parse(body) : null).toMatchObject({
      to: [{ email: 'staff@example.test' }],
      subject: 'Reset your SSP Motor Trading password',
      textContent: expect.stringContaining(link),
      htmlContent: expect.stringContaining(`href="${link}"`),
    })
    expect(body).toContain('expires one hour')
  })

  it('rejects invalid origins and tokens before contacting Brevo', async () => {
    const send = vi.fn<typeof fetch>()

    expect(() => createPasswordResetDelivery({ ...config, appOrigin: 'http://ssp.example.test' }, send))
      .toThrow()
    await expect(createPasswordResetDelivery(config, send)('staff@example.test', 'invalid'))
      .rejects.toThrow()
    expect(send).not.toHaveBeenCalled()
  })
})

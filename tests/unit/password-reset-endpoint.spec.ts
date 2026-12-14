import { createApp, defineEventHandler, toWebHandler } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '../../server/api/auth/request-password-reset.post'
import { createPasswordResetDelivery } from '../../server/services/auth/password-reset-email'
import { passwordResetReply, requestPasswordReset } from '../../server/services/auth/request-password-reset'

vi.mock('../../server/services/auth/password-reset-email', () => ({
  createPasswordResetDelivery: vi.fn(),
}))

vi.mock(import('../../server/services/auth/request-password-reset'), async (importOriginal) => ({
  ...await importOriginal(),
  requestPasswordReset: vi.fn(),
}))

const origin = 'https://127.0.0.1:8787'
const knownEmail = 'staff@example.test'

function createLocalHandler(enabled: boolean, overrides: Record<string, unknown> = {}) {
  const background: Promise<unknown>[] = []
  const app = createApp()
  app.use(defineEventHandler((event) => {
    event.context.cloudflare = {
      env: {
        DB: {},
        ENABLE_LOCAL_PASSWORD_RESET_REQUEST: String(enabled),
        ENABLE_LOCAL_PASSWORD_RESET: 'true',
        LOCAL_SESSION_ORIGIN: origin,
        PASSWORD_RESET_EMAIL_APP_ORIGIN: origin,
        BREVO_API_KEY: 'synthetic-test-key',
        BREVO_SENDER_EMAIL: 'accounts@example.test',
        PASSWORD_RESET_LIMIT: { limit: async () => ({ success: true }) },
        ...overrides,
      },
    }
    event.context.waitUntil = (task: Promise<unknown>) => {
      background.push(task)
    }
  }))
  app.use('/api/auth/request-password-reset', handler)
  const dispatch = toWebHandler(app)

  return {
    background,
    request(email: string, requestOrigin = origin) {
      const body = JSON.stringify({ email })
      return dispatch(new Request(`${origin}/api/auth/request-password-reset`, {
        method: 'POST',
        headers: {
          origin: requestOrigin,
          'content-type': 'application/json',
          'content-length': String(new TextEncoder().encode(body).byteLength),
        },
        body,
      }))
    },
  }
}

describe('local password reset endpoint', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('replies identically for known and unknown addresses without waiting for delivery', async () => {
    const delivery = Promise.withResolvers<undefined>()
    const deliver = vi.fn(() => delivery.promise)
    vi.mocked(createPasswordResetDelivery).mockReturnValue(deliver)
    vi.mocked(requestPasswordReset).mockImplementation(async (_db, address, send) => {
      if (address === knownEmail) {
        await send(address, 'a'.repeat(64))
      }
      return passwordResetReply
    })
    const { request, background } = createLocalHandler(true)

    try {
      const [known, unknown] = await Promise.all([
        request(knownEmail),
        request('unknown@example.test'),
      ])

      for (const response of [known, unknown]) {
        expect(response.status).toBe(202)
        expect(response.headers.get('cache-control')).toBe('no-store')
        expect(await response.json()).toEqual({ message: passwordResetReply })
      }

      expect(background).toHaveLength(2)
    } finally {
      delivery.resolve(undefined)
      await Promise.all(background)
    }

    expect(deliver).toHaveBeenCalledTimes(1)
    expect(deliver).toHaveBeenCalledWith(knownEmail, 'a'.repeat(64))
  })

  it('schedules no work while the endpoint is disabled', async () => {
    const { request, background } = createLocalHandler(false)

    expect((await request(knownEmail)).status).toBe(404)
    expect(background).toHaveLength(0)
    expect(requestPasswordReset).not.toHaveBeenCalled()
    expect(createPasswordResetDelivery).not.toHaveBeenCalled()
  })

  it('accepts a configured remote origin and rejects a different origin', async () => {
    const remoteOrigin = 'https://staging.example.test'
    vi.mocked(createPasswordResetDelivery).mockReturnValue(vi.fn(async () => undefined))
    vi.mocked(requestPasswordReset).mockResolvedValue(passwordResetReply)
    const { request, background } = createLocalHandler(false, {
      ENABLE_LOCAL_PASSWORD_RESET: 'false',
      ENABLE_AUTH_SESSIONS: 'true',
      AUTH_APP_ORIGIN: remoteOrigin,
      PASSWORD_RESET_EMAIL_APP_ORIGIN: remoteOrigin,
    })

    expect((await request(knownEmail, origin)).status).toBe(403)
    expect(background).toHaveLength(0)

    expect((await request(knownEmail, remoteOrigin)).status).toBe(202)
    await Promise.all(background)
    expect(requestPasswordReset).toHaveBeenCalledTimes(1)
  })
})

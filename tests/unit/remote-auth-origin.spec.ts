import { createApp, defineEventHandler, toWebHandler } from 'h3'
import { describe, expect, it } from 'vitest'
import activationHandler from '../../server/api/auth/activate-invitation.post'
import resetHandler from '../../server/api/auth/reset-password.post'
import totpHandler from '../../server/api/auth/totp/enrollment-challenge.post'

const remoteOrigin = 'https://staging.example.test'

function createRoute(path: string, handler: Parameters<ReturnType<typeof createApp>['use']>[1]) {
  const app = createApp()
  app.use(defineEventHandler((event) => {
    event.context.cloudflare = {
      env: {
        ENABLE_AUTH_SESSIONS: 'true',
        AUTH_APP_ORIGIN: remoteOrigin,
      },
    }
  }))
  app.use(path, handler)
  const dispatch = toWebHandler(app)

  return (origin: string) => dispatch(new Request(`${remoteOrigin}${path}`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', 'content-length': '2' },
    body: '{}',
  }))
}

describe('remote authentication origin gates', () => {
  it.each([
    ['/api/auth/activate-invitation', activationHandler],
    ['/api/auth/reset-password', resetHandler],
    ['/api/auth/totp/enrollment-challenge', totpHandler],
  ] as const)('%s rejects a different origin before accessing bindings', async (path, handler) => {
    const request = createRoute(path, handler)

    expect((await request('https://other.example.test')).status).toBe(403)
    expect((await request(remoteOrigin)).status).toBe(503)
  })
})

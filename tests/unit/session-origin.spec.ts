import { describe, expect, it } from 'vitest'
import { resolveSessionOrigin } from '../../server/utils/local-session-request'

describe('session origin configuration', () => {
  it('preserves the explicit local origin for local sessions', () => {
    expect(resolveSessionOrigin({
      ENABLE_LOCAL_SESSIONS: 'true',
      LOCAL_SESSION_ORIGIN: 'https://127.0.0.1:8787',
    })).toBe('https://127.0.0.1:8787')
  })

  it('requires a bare HTTPS origin for remote sessions', () => {
    expect(resolveSessionOrigin({
      ENABLE_AUTH_SESSIONS: 'true',
      AUTH_APP_ORIGIN: 'https://staging.example.test',
    })).toBe('https://staging.example.test')

    for (const origin of [
      'http://staging.example.test',
      'https://staging.example.test/path',
      'https://staging.example.test?next=/',
      'https://user@staging.example.test',
      'not-a-url',
    ]) {
      expect(resolveSessionOrigin({ ENABLE_AUTH_SESSIONS: 'true', AUTH_APP_ORIGIN: origin })).toBeNull()
    }
  })

  it('does not fall back to local origin when remote configuration is invalid', () => {
    expect(resolveSessionOrigin({
      ENABLE_LOCAL_SESSIONS: 'true',
      LOCAL_SESSION_ORIGIN: 'https://127.0.0.1:8787',
      ENABLE_AUTH_SESSIONS: 'true',
      AUTH_APP_ORIGIN: 'http://staging.example.test',
    })).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'
import { matchTotpStep } from '../../server/services/auth/totp'

// Public SHA-1 test secret from RFC 6238 Appendix B.
const secret = new TextEncoder().encode('12345678901234567890')

describe('TOTP verification', () => {
  it('matches RFC 6238 codes reduced to six digits', async () => {
    expect(await matchTotpStep(secret, '287082', 59_000)).toBe(1)
    expect(await matchTotpStep(secret, '005924', 1_234_567_890_000)).toBe(41_152_263)
  })

  it('allows one step of clock drift in either direction', async () => {
    expect(await matchTotpStep(secret, '287082', 29_000)).toBe(1)
    expect(await matchTotpStep(secret, '287082', 89_000)).toBe(1)
  })

  it('rejects incorrect, malformed, and stale codes', async () => {
    expect(await matchTotpStep(secret, '287083', 59_000)).toBeNull()
    expect(await matchTotpStep(secret, '28708', 59_000)).toBeNull()
    expect(await matchTotpStep(secret, '287082', 90_000)).toBeNull()
  })
})

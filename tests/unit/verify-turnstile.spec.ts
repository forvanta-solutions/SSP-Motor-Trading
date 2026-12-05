import { afterEach, expect, it, vi } from 'vitest'
import { verifyTurnstile } from '../../server/services/public/verify-turnstile'

afterEach(() => vi.unstubAllGlobals())

it('requires successful Siteverify validation for the expected hostname', async () => {
  const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, hostname: 'example.com' }), {
    status: 200, headers: { 'Content-Type': 'application/json' },
  }))
  vi.stubGlobal('fetch', request)
  expect(await verifyTurnstile('synthetic-token', 'synthetic-secret', 'example.com')).toBe(true)
  expect(await verifyTurnstile('synthetic-token', 'synthetic-secret', 'ssp.example.test')).toBe(false)
  expect(request).toHaveBeenCalledWith('https://challenges.cloudflare.com/turnstile/v0/siteverify',
    expect.objectContaining({ method: 'POST' }))
})

it('fails closed when Siteverify is unavailable', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Synthetic network failure')))
  expect(await verifyTurnstile('synthetic-token', 'synthetic-secret', 'example.com')).toBe(false)
})

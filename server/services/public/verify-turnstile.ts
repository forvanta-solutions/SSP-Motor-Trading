export async function verifyTurnstile(token: string, secret: string, expectedHostname: string) {
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) return false
    const result: unknown = await response.json()
    if (!result || typeof result !== 'object') return false
    const verified = result as { success?: unknown, hostname?: unknown }
    return verified.success === true && verified.hostname === expectedHostname
  } catch {
    return false
  }
}

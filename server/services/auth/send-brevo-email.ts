const brevoEndpoint = 'https://api.brevo.com/v3/smtp/email'
const requestTimeoutMs = 10_000

interface TransactionalEmail {
  sender: { email: string, name: string }
  to: { email: string }[]
  subject: string
  htmlContent: string
  textContent: string
}

/** Returns the provider's acceptance ID. This does not confirm inbox delivery. */
export async function sendBrevoEmail(
  apiKey: string,
  message: TransactionalEmail,
  send: typeof fetch = globalThis.fetch,
): Promise<string> {
  if (!apiKey.trim()) {
    throw new Error('Brevo credentials are missing')
  }

  let response: Response

  try {
    response = await send(brevoEndpoint, {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(message),
      redirect: 'error',
      signal: AbortSignal.timeout(requestTimeoutMs),
    })
  } catch (error) {
    console.warn('Brevo email request failed before a response', error instanceof Error ? error.name : 'unknown')
    throw new Error('Brevo request failed before acceptance could be confirmed', { cause: error })
  }

  if (response.status !== 201) {
    // Brevo explains refusals as { code, message }, e.g. an unverified sender or an unrecognised IP.
    // Log it so `wrangler tail` and the Workers logs show why, without the key or the recipient.
    const reason: unknown = await response.json().catch(() => null)
    const code = reason && typeof reason === 'object' && 'code' in reason ? String(reason.code).slice(0, 80) : ''
    const detail = reason && typeof reason === 'object' && 'message' in reason ? String(reason.message).slice(0, 300) : ''
    console.warn(`Brevo refused the email: HTTP ${response.status} ${code} ${detail}`.trim())
    throw new Error(`Brevo returned HTTP ${response.status} for the email request`)
  }

  const receipt: unknown = await response.json().catch(() => null)

  if (!receipt || typeof receipt !== 'object' || !('messageId' in receipt)
    || typeof receipt.messageId !== 'string' || !receipt.messageId.trim()) {
    throw new Error('Brevo response did not include an acceptance ID')
  }

  return receipt.messageId
}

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
  } catch {
    throw new Error('Brevo request failed before acceptance could be confirmed')
  }

  if (response.status !== 201) {
    throw new Error(`Brevo returned HTTP ${response.status} for the email request`)
  }

  const receipt: unknown = await response.json().catch(() => null)

  if (!receipt || typeof receipt !== 'object' || !('messageId' in receipt)
    || typeof receipt.messageId !== 'string' || !receipt.messageId.trim()) {
    throw new Error('Brevo response did not include an acceptance ID')
  }

  return receipt.messageId
}

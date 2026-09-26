const invitationLifetimeMs = 24 * 60 * 60 * 1000

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function digestInvitationToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return toHex(new Uint8Array(digest))
}

export async function createInvitationToken(createdAt = Date.now()) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)))

  return {
    token,
    tokenDigest: await digestInvitationToken(token),
    createdAt,
    expiresAt: createdAt + invitationLifetimeMs,
  }
}

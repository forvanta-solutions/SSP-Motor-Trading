import { digestOpaqueToken, generateOpaqueToken } from './opaque-token'

const invitationLifetimeMs = 24 * 60 * 60 * 1000

export { digestOpaqueToken as digestInvitationToken }

export async function createInvitationToken(createdAt = Date.now()) {
  const token = generateOpaqueToken()

  return {
    token,
    tokenDigest: await digestOpaqueToken(token),
    createdAt,
    expiresAt: createdAt + invitationLifetimeMs,
  }
}

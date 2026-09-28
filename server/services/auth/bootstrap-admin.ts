import type { drizzle } from 'drizzle-orm/d1'
import { createInvitationToken } from './invitation-token'

interface FirstAdminInput {
  name: string
  username: string
  email: string
  phone: string
}

export async function bootstrapAdmin(
  binding: Parameters<typeof drizzle>[0],
  input: FirstAdminInput,
) {
  const userId = crypto.randomUUID()
  const invitationId = crypto.randomUUID()
  const { token, tokenDigest, createdAt, expiresAt } = await createInvitationToken()

  const [account] = await binding.batch([
    binding.prepare(`
      INSERT INTO users (id, name, username, email, phone, role)
      SELECT ?, ?, ?, ?, ?, 'admin'
      WHERE NOT EXISTS (SELECT 1 FROM users WHERE role = 'admin')
    `).bind(userId, input.name, input.username, input.email, input.phone),
    binding.prepare(`
      INSERT INTO user_invitations
        (id, user_id, token_digest, created_at, expires_at)
      SELECT ?, id, ?, ?, ?
      FROM users
      WHERE id = ?
    `).bind(invitationId, tokenDigest, createdAt, expiresAt, userId),
  ])

  return account?.meta.changes === 1 ? { userId, token } : null
}

import { sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { digestInvitationToken } from './invitation-token'
import { hashPassword } from './password'

type Database = ReturnType<typeof drizzle>

export async function redeemInvitation(
  db: Database,
  token: string,
  password: string,
): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/.test(token)) {
    return false
  }

  const tokenDigest = await digestInvitationToken(token)
  const passwordHash = await hashPassword(password)
  const redemptionId = crypto.randomUUID()
  const now = Date.now()

  const [, activated] = await db.batch([
    db.run(sql`
      UPDATE user_invitations
      SET consumed_at = ${now}, redemption_id = ${redemptionId}
      WHERE token_digest = ${tokenDigest}
        AND consumed_at IS NULL
        AND revoked_at IS NULL
        AND expires_at > ${now}
        AND EXISTS (
          SELECT 1 FROM users
          WHERE users.id = user_invitations.user_id
            AND users.activated_at IS NULL
        )
    `),
    db.run(sql`
      UPDATE users
      SET password_hash = ${passwordHash}, activated_at = ${now}
      WHERE id = (
        SELECT user_id FROM user_invitations
        WHERE redemption_id = ${redemptionId}
      )
      AND activated_at IS NULL
    `),
  ])

  return activated.meta.changes === 1
}

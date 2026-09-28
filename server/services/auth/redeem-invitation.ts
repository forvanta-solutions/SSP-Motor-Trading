import { and, eq, gt, inArray, isNull } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { userInvitations } from '../../../database/schema/user-invitations'
import { users } from '../../../database/schema/users'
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

  const pendingAccounts = db.select({ id: users.id })
    .from(users)
    .where(isNull(users.activatedAt))

  const claimInvitation = db.update(userInvitations)
    .set({ consumedAt: now, redemptionId })
    .where(and(
      eq(userInvitations.tokenDigest, tokenDigest),
      isNull(userInvitations.consumedAt),
      isNull(userInvitations.revokedAt),
      gt(userInvitations.expiresAt, now),
      inArray(userInvitations.userId, pendingAccounts),
    ))

  const claimedAccount = db.select({ id: userInvitations.userId })
    .from(userInvitations)
    .where(eq(userInvitations.redemptionId, redemptionId))

  const activateAccount = db.update(users)
    .set({ passwordHash, activatedAt: now })
    .where(and(
      inArray(users.id, claimedAccount),
      isNull(users.activatedAt),
    ))
    .returning({ id: users.id })

  const [, activated] = await db.batch([claimInvitation, activateAccount])

  return activated.length === 1
}

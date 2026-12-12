import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { passwordResetEmailAttempts } from '../../../database/schema/password-reset-email-attempts'
import { passwordResetLifetimeMs, passwordResetTokens } from '../../../database/schema/password-reset-tokens'
import { users } from '../../../database/schema/users'
import { passwordResetEmailSchema } from '../../../shared/validation/password-reset-request'
import { digestOpaqueToken, generateOpaqueToken } from './opaque-token'

type Database = ReturnType<typeof drizzle>
type DeliverResetLink = (email: string, token: string) => Promise<string> | Promise<void>
export const passwordResetReply = 'If an eligible account exists, a password reset link will be sent.'

/** Run behind rate limiting and keep delivery timing out of the public response. */
export async function requestPasswordReset(
  db: Database,
  email: string,
  deliver: DeliverResetLink,
): Promise<string> {
  const parsed = passwordResetEmailSchema.safeParse(email)

  if (!parsed.success) {
    return passwordResetReply
  }

  const eligible = and(
    isNotNull(users.activatedAt),
    isNotNull(users.passwordHash),
    isNull(users.disabledAt),
  )
  const account = await db.select({ id: users.id, email: users.email }).from(users)
    .where(and(eligible, sql`lower(${users.email}) = lower(${parsed.data})`))
    .get()

  if (!account) {
    return passwordResetReply
  }

  const token = generateOpaqueToken()
  const tokenDigest = await digestOpaqueToken(token)
  const createdAt = Date.now()
  const expiresAt = createdAt + passwordResetLifetimeMs
  const eligibleAccount = db.select({
    userId: users.id,
    tokenDigest: sql<string>`${tokenDigest}`.as('token_digest'),
    createdAt: sql<number>`${createdAt}`.as('created_at'),
    expiresAt: sql<number>`${expiresAt}`.as('expires_at'),
    consumedAt: sql<null>`NULL`.as('consumed_at'),
    redemptionId: sql<null>`NULL`.as('redemption_id'),
  }).from(users).where(and(
    eligible,
    eq(users.id, account.id),
    eq(users.email, account.email),
  ))

  const issued = await db.insert(passwordResetTokens)
    .select(eligibleAccount)
    .onConflictDoUpdate({
      target: passwordResetTokens.userId,
      set: { tokenDigest, createdAt, expiresAt, consumedAt: null, redemptionId: null },
    })
    .returning({ userId: passwordResetTokens.userId })

  if (issued.length === 1) {
    const attemptId = crypto.randomUUID()
    await db.insert(passwordResetEmailAttempts).values({
      id: attemptId, requestedAt: Date.now(), status: 'claimed',
    })
    try {
      const messageId = await deliver(account.email, token)
      if (typeof messageId !== 'string' || !messageId.trim()) {
        throw new Error('Provider acceptance was not confirmed')
      }
      await db.update(passwordResetEmailAttempts)
        .set({ status: 'accepted', providerMessageId: messageId, resolvedAt: Date.now() })
        .where(eq(passwordResetEmailAttempts.id, attemptId))
    } catch {
      await db.update(passwordResetEmailAttempts)
        .set({ status: 'uncertain', resolvedAt: Date.now() })
        .where(and(eq(passwordResetEmailAttempts.id, attemptId), eq(passwordResetEmailAttempts.status, 'claimed')))
        .catch(() => {})
      console.warn('Password reset email submission could not be confirmed')
    }
  }

  return passwordResetReply
}

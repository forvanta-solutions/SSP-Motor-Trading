import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

/** Invitation rows remain as audit history and are rejected by their expiry guard. */
export async function deleteExpiredAuthTokens(db: Database, now = Date.now()) {
  const [resets, challenges] = await db.$client.batch([
    db.$client.prepare('DELETE FROM password_reset_tokens WHERE expires_at < ?').bind(now),
    db.$client.prepare('DELETE FROM totp_enrollment_challenges WHERE expires_at < ?').bind(now),
  ])
  return { passwordResets: resets.meta.changes, totpChallenges: challenges.meta.changes }
}

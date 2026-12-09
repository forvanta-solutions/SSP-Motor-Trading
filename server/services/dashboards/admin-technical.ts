import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

type SummaryRow = {
  activeAccounts: number
  disabledAccounts: number
  pendingInvitations: number
  activeSessions: number
  activatedCurrentPeriod: number
  activatedPreviousPeriod: number
}

const dayMs = 24 * 60 * 60 * 1000

export async function readAdminTechnicalDashboard(db: Database, now: number, periodDays = 30) {
  const currentStart = now - periodDays * dayMs
  const previousStart = now - 2 * periodDays * dayMs
  const row = await db.$client.prepare(`
    SELECT
      (SELECT COUNT(*) FROM users WHERE activated_at IS NOT NULL AND disabled_at IS NULL) AS activeAccounts,
      (SELECT COUNT(*) FROM users WHERE disabled_at IS NOT NULL) AS disabledAccounts,
      (SELECT COUNT(*) FROM user_invitations AS invitation
        JOIN users AS account ON account.id = invitation.user_id
        WHERE account.activated_at IS NULL AND account.disabled_at IS NULL
          AND invitation.consumed_at IS NULL AND invitation.revoked_at IS NULL
          AND invitation.expires_at > ?) AS pendingInvitations,
      (SELECT COUNT(*) FROM user_sessions AS session
        JOIN users AS account ON account.id = session.user_id
        WHERE account.activated_at IS NOT NULL AND account.disabled_at IS NULL
          AND session.revoked_at IS NULL AND session.created_at <= ? AND session.expires_at > ?) AS activeSessions,
      (SELECT COUNT(*) FROM users WHERE activated_at >= ? AND activated_at <= ?) AS activatedCurrentPeriod,
      (SELECT COUNT(*) FROM users WHERE activated_at >= ? AND activated_at < ?) AS activatedPreviousPeriod
  `).bind(now, now, now, currentStart, now, previousStart, currentStart).first<SummaryRow>()
  if (!row) throw new Error('Admin dashboard summary unavailable')
  return {
    activeAccounts: row.activeAccounts,
    disabledAccounts: row.disabledAccounts,
    pendingInvitations: row.pendingInvitations,
    activeSessions: row.activeSessions,
    activationComparison: {
      currentPeriod: row.activatedCurrentPeriod,
      previousPeriod: row.activatedPreviousPeriod,
    },
  }
}

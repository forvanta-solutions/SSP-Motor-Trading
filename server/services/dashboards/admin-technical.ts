import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

type SummaryRow = {
  activeAccounts: number
  disabledAccounts: number
  pendingInvitations: number
  activeSessions: number
  activatedLast30Days: number
  activatedPrevious30Days: number
}

const dayMs = 24 * 60 * 60 * 1000

export async function readAdminTechnicalDashboard(db: Database, now: number) {
  const currentStart = now - 30 * dayMs
  const previousStart = now - 60 * dayMs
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
      (SELECT COUNT(*) FROM users WHERE activated_at >= ? AND activated_at <= ?) AS activatedLast30Days,
      (SELECT COUNT(*) FROM users WHERE activated_at >= ? AND activated_at < ?) AS activatedPrevious30Days
  `).bind(now, now, now, currentStart, now, previousStart, currentStart).first<SummaryRow>()
  if (!row) throw new Error('Admin dashboard summary unavailable')
  return {
    activeAccounts: row.activeAccounts,
    disabledAccounts: row.disabledAccounts,
    pendingInvitations: row.pendingInvitations,
    activeSessions: row.activeSessions,
    activationComparison: {
      last30Days: row.activatedLast30Days,
      previous30Days: row.activatedPrevious30Days,
    },
  }
}

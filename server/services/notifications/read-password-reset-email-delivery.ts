import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>
type DeliveryStatus = 'all' | 'claimed' | 'accepted' | 'uncertain'

export async function readPasswordResetEmailDelivery(db: Database, page: number, status: DeliveryStatus) {
  const rows = await db.$client.prepare(`
    SELECT attempt.id, attempt.requested_at AS requestedAt, attempt.resolved_at AS resolvedAt,
      attempt.status, attempt.provider_message_id AS providerMessageId,
      EXISTS (SELECT 1 FROM password_reset_email_retry_authorizations AS authorization
        WHERE authorization.attempt_id = attempt.id) AS retryAuthorized,
      (attempt.status = 'uncertain' AND attempt.user_id IS NOT NULL
        AND attempt.id = (SELECT latest.id FROM password_reset_email_attempts AS latest
          WHERE latest.user_id = attempt.user_id ORDER BY latest.requested_at DESC, latest.id DESC LIMIT 1)
        AND EXISTS (SELECT 1 FROM users AS account WHERE account.id = attempt.user_id
          AND account.activated_at IS NOT NULL AND account.disabled_at IS NULL)
        AND NOT EXISTS (SELECT 1 FROM password_reset_email_retry_authorizations AS authorization
          WHERE authorization.attempt_id = attempt.id)) AS canAuthorize
    FROM password_reset_email_attempts AS attempt
    WHERE (? = 'all' OR attempt.status = ?)
    ORDER BY requested_at DESC, id DESC LIMIT 26 OFFSET ?
  `).bind(status, status, (page - 1) * 25).all<{
    id: string, requestedAt: number, resolvedAt: number | null,
    status: 'claimed' | 'accepted' | 'uncertain', providerMessageId: string | null,
    retryAuthorized: number, canAuthorize: number
  }>()
  return { attempts: rows.results.slice(0, 25), hasNextPage: rows.results.length > 25 }
}

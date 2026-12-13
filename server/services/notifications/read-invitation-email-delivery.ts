import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>
type DeliveryStatus = 'all' | 'claimed' | 'accepted' | 'uncertain'

export async function readInvitationEmailDelivery(db: Database, page: number, status: DeliveryStatus) {
  const rows = await db.$client.prepare(`
    WITH delivery AS (
      SELECT attempt.invitation_id AS id, attempt.requested_at AS requestedAt,
        COALESCE(acceptance.accepted_at, attempt.resolved_at) AS resolvedAt,
        CASE WHEN acceptance.invitation_id IS NOT NULL THEN 'accepted' ELSE attempt.status END AS status,
        acceptance.provider_message_id AS providerMessageId,
        EXISTS (SELECT 1 FROM invitation_email_retry_authorizations AS authorization
          WHERE authorization.invitation_id = attempt.invitation_id) AS retryAuthorized,
        (attempt.status = 'uncertain' AND acceptance.invitation_id IS NULL
          AND invitation.id = (SELECT latest.id FROM user_invitations AS latest
            WHERE latest.user_id = invitation.user_id ORDER BY latest.created_at DESC, latest.id DESC LIMIT 1)
          AND invitation.revoked_at IS NULL AND invitation.consumed_at IS NULL
          AND invitation.expires_at > ? AND account.activated_at IS NULL AND account.disabled_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM invitation_email_retry_authorizations AS authorization
            WHERE authorization.invitation_id = attempt.invitation_id)) AS canAuthorize
      FROM invitation_email_attempts AS attempt
      JOIN user_invitations AS invitation ON invitation.id = attempt.invitation_id
      JOIN users AS account ON account.id = invitation.user_id
      LEFT JOIN invitation_email_acceptances AS acceptance ON acceptance.invitation_id = attempt.invitation_id
    )
    SELECT * FROM delivery WHERE (? = 'all' OR status = ?)
    ORDER BY requestedAt DESC, id DESC LIMIT 26 OFFSET ?
  `).bind(Date.now(), status, status, (page - 1) * 25).all<{
    id: string, requestedAt: number, resolvedAt: number | null,
    status: 'claimed' | 'accepted' | 'uncertain', providerMessageId: string | null,
    retryAuthorized: number, canAuthorize: number
  }>()
  return { attempts: rows.results.slice(0, 25), hasNextPage: rows.results.length > 25 }
}

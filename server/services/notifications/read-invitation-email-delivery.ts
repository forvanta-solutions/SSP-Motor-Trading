import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>
type DeliveryStatus = 'all' | 'claimed' | 'accepted' | 'uncertain'

export async function readInvitationEmailDelivery(db: Database, page: number, status: DeliveryStatus) {
  const rows = await db.$client.prepare(`
    WITH delivery AS (
      SELECT attempt.invitation_id AS id, attempt.requested_at AS requestedAt,
        COALESCE(acceptance.accepted_at, attempt.resolved_at) AS resolvedAt,
        CASE WHEN acceptance.invitation_id IS NOT NULL THEN 'accepted' ELSE attempt.status END AS status,
        acceptance.provider_message_id AS providerMessageId
      FROM invitation_email_attempts AS attempt
      LEFT JOIN invitation_email_acceptances AS acceptance ON acceptance.invitation_id = attempt.invitation_id
    )
    SELECT * FROM delivery WHERE (? = 'all' OR status = ?)
    ORDER BY requestedAt DESC, id DESC LIMIT 26 OFFSET ?
  `).bind(status, status, (page - 1) * 25).all<{
    id: string, requestedAt: number, resolvedAt: number | null,
    status: 'claimed' | 'accepted' | 'uncertain', providerMessageId: string | null
  }>()
  return { attempts: rows.results.slice(0, 25), hasNextPage: rows.results.length > 25 }
}

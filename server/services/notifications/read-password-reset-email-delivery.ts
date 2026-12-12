import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>
type DeliveryStatus = 'all' | 'claimed' | 'accepted' | 'uncertain'

export async function readPasswordResetEmailDelivery(db: Database, page: number, status: DeliveryStatus) {
  const rows = await db.$client.prepare(`
    SELECT id, requested_at AS requestedAt, resolved_at AS resolvedAt,
      status, provider_message_id AS providerMessageId
    FROM password_reset_email_attempts
    WHERE (? = 'all' OR status = ?)
    ORDER BY requested_at DESC, id DESC LIMIT 26 OFFSET ?
  `).bind(status, status, (page - 1) * 25).all<{
    id: string, requestedAt: number, resolvedAt: number | null,
    status: 'claimed' | 'accepted' | 'uncertain', providerMessageId: string | null
  }>()
  return { attempts: rows.results.slice(0, 25), hasNextPage: rows.results.length > 25 }
}

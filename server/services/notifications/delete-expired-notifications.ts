import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>
export const notificationRetentionMs = 90 * 24 * 60 * 60 * 1000

export async function deleteExpiredNotifications(db: Database, now = Date.now()) {
  const cutoff = now - notificationRetentionMs
  const result = await db.$client.prepare(`
    DELETE FROM notifications WHERE created_at < ?
  `).bind(cutoff).run()
  return result.meta.changes
}

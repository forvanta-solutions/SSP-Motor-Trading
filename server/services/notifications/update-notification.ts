import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function updateNotification(db: Database, recipientId: string, id: string, action: 'read' | 'archive', now = Date.now()) {
  const column = action === 'read' ? 'read_at' : 'archived_at'
  const result = await db.$client.prepare(`
    UPDATE notifications SET ${column} = COALESCE(${column}, ?)
    WHERE id = ? AND recipient_id = ? AND archived_at IS NULL
  `).bind(now, id, recipientId).run()
  return result.meta.changes === 1
}

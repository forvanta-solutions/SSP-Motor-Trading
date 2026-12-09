import { drizzle } from 'drizzle-orm/d1'
import { deleteExpiredNotifications } from '../services/notifications/delete-expired-notifications'

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('cloudflare:scheduled', async ({ controller, env }) => {
    if (controller.cron !== '0 0 * * *') return
    const binding = (env as { DB?: Parameters<typeof drizzle>[0] } | undefined)?.DB
    if (!binding) throw new Error('Notification cleanup requires the DB binding')
    const deleted = await deleteExpiredNotifications(drizzle(binding), controller.scheduledTime)
    console.info('Notification cleanup completed', { deleted })
  })
})

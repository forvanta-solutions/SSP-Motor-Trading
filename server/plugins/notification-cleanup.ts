import { drizzle } from 'drizzle-orm/d1'
import { deleteExpiredNotifications } from '../services/notifications/delete-expired-notifications'
import { deleteExpiredAuthTokens } from '../services/auth/delete-expired-auth-tokens'

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('cloudflare:scheduled', async ({ controller, env }) => {
    if (controller.cron !== '0 0 * * *') return
    const binding = (env as { DB?: Parameters<typeof drizzle>[0] } | undefined)?.DB
    if (!binding) throw new Error('Notification cleanup requires the DB binding')
    const db = drizzle(binding)
    const notifications = await deleteExpiredNotifications(db, controller.scheduledTime)
    const tokens = await deleteExpiredAuthTokens(db, controller.scheduledTime)
    console.info('Daily cleanup completed', { notifications, ...tokens })
  })
})

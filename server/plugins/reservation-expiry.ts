import { drizzle } from 'drizzle-orm/d1'
import { expireReservations } from '../services/reservations/expire-reservations'
import { queueExpiryReminders } from '../services/reservations/queue-expiry-reminders'

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('cloudflare:scheduled', async ({ controller, env }) => {
    if (controller.cron !== '*/15 * * * *') return

    const binding = (env as { DB?: Parameters<typeof drizzle>[0] } | undefined)?.DB
    if (!binding) {
      throw new Error('Reservation expiry requires the DB binding')
    }

    const db = drizzle(binding)
    const result = await expireReservations(db, controller.scheduledTime)
    const remindersQueued = await queueExpiryReminders(db)
    console.info('Reservation expiry check completed', { ...result, remindersQueued })
  })
})

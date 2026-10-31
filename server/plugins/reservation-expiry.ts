import { drizzle } from 'drizzle-orm/d1'
import { expireReservations } from '../services/reservations/expire-reservations'

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('cloudflare:scheduled', async ({ controller, env }) => {
    if (controller.cron !== '*/15 * * * *') return

    const binding = (env as { DB?: Parameters<typeof drizzle>[0] } | undefined)?.DB
    if (!binding) {
      throw new Error('Reservation expiry requires the DB binding')
    }

    const result = await expireReservations(drizzle(binding), controller.scheduledTime)
    console.info('Reservation expiry check completed', result)
  })
})

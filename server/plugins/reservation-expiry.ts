import { drizzle } from 'drizzle-orm/d1'
import { expireReservations } from '../services/reservations/expire-reservations'
import { queueExpiryReminders } from '../services/reservations/queue-expiry-reminders'
import { expireSaleDrafts } from '../services/sales/expire-sale-drafts'
import { publishReservationReminders } from '../services/notifications/publish-reservation-reminders'
import { publishHandoverReviewNotifications } from '../services/notifications/publish-handover-reviews'
import { publishPaymentVerificationNotifications } from '../services/notifications/publish-payment-verifications'
import { publishHandoverFinalizationApprovalNotifications } from '../services/notifications/publish-handover-finalization-approvals'
import { publishCeoApprovalNotifications } from '../services/notifications/publish-ceo-approvals'

async function runReservationExpiry(db: ReturnType<typeof drizzle>, cutoff: number) {
  const result = await expireReservations(db, cutoff)
  const remindersQueued = await queueExpiryReminders(db, cutoff)
  const notificationsPublished = await publishReservationReminders(db, cutoff)
  console.info('Reservation expiry check completed', { ...result, remindersQueued, notificationsPublished })
}

async function runSaleDraftExpiry(db: ReturnType<typeof drizzle>, cutoff: number) {
  const result = await expireSaleDrafts(db, cutoff)
  console.info('Sale draft expiry check completed', result)
}

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('cloudflare:scheduled', async ({ controller, env }) => {
    if (controller.cron !== '*/15 * * * *') return

    const binding = (env as { DB?: Parameters<typeof drizzle>[0] } | undefined)?.DB
    if (!binding) {
      throw new Error('Scheduled expiry requires the DB binding')
    }

    const db = drizzle(binding)
    const results = await Promise.allSettled([
      runReservationExpiry(db, controller.scheduledTime),
      runSaleDraftExpiry(db, controller.scheduledTime),
      publishHandoverReviewNotifications(db, controller.scheduledTime),
      publishPaymentVerificationNotifications(db, controller.scheduledTime),
      publishHandoverFinalizationApprovalNotifications(db, controller.scheduledTime),
      publishCeoApprovalNotifications(db, controller.scheduledTime),
    ])
    const failures = results.filter(result => result.status === 'rejected')
    if (failures.length) {
      throw new AggregateError(failures.map(failure => failure.reason), 'Scheduled expiry failed')
    }
  })
})

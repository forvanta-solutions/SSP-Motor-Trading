<script setup lang="ts">
import { formatColomboDateInput } from '../../../shared/time/colombo'
import type { NotificationItem } from '~/utils/notification-display'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Notifications | SSP Motor Trading', robots: 'noindex, nofollow' })

const page = ref(1)
const { data, status, refresh } = await useFetch<{ notifications: NotificationItem[], hasNextPage: boolean }>('/api/notifications', {
  query: { page }, server: false,
})
const updating = ref<string | null>(null)
const errorMessage = ref('')
const unread = useNuxtData<{ unread: number }>('notification-unread-count').data
function iconFor(notice: NotificationItem) {
  if (notice.eventType.startsWith('handover')) return 'handover'
  if (notice.eventType.includes('payment')) return 'payment'
  if (notice.eventType === 'reservation_expiry_reminder') return 'calendar'
  if (notice.eventType === 'vehicle_price_approval_needed') return 'tag'
  return 'document'
}

async function act(id: string, action: 'read' | 'archive') {
  if (updating.value) return
  updating.value = id
  errorMessage.value = ''
  try {
    await $fetch(`/api/notifications/${id}`, { method: 'POST', body: { action }, retry: 0 })
    await refresh()
    await refreshNuxtData('notification-unread-count')
  } catch {
    errorMessage.value = 'Could not update the notification. Try again.'
  } finally {
    updating.value = null
  }
}

let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  timer = setInterval(() => {
    if (document.visibilityState === 'visible') void refresh()
  }, 60_000)
})
onUnmounted(() => { if (timer) clearInterval(timer) })
</script>

<template>
  <main class="v1-page notification-workspace">
    <section class="notification-hero" aria-labelledby="notification-title">
      <span class="notification-hero-icon"><V1Icon name="shield" /></span>
      <div class="notification-hero-copy">
        <p class="notification-eyebrow">SSP OPERATIONS</p>
        <h1 id="notification-title">Notifications</h1>
        <p>Updates for work assigned to you and actions that need your attention. This page refreshes every minute.</p>
      </div>
      <span v-if="unread" class="notification-hero-count" aria-live="polite">
        <strong>{{ unread.unread }}</strong> unread {{ unread.unread === 1 ? 'notification' : 'notifications' }}
      </span>
    </section>
    <p v-if="errorMessage" class="notification-feedback is-error" role="alert">{{ errorMessage }}</p>
    <section class="notification-results" aria-labelledby="notification-results-title">
      <div class="notification-results-heading">
        <h2 id="notification-results-title">Your notifications</h2>
        <span>{{ status === 'pending' ? 'Updating…' : `Page ${page}` }}</span>
      </div>
      <p v-if="status === 'pending' && !data" class="public-state"><SspWheelLoader inline label="Loading notifications…" /></p>
      <div v-else-if="status === 'error'" class="notification-feedback is-error" role="alert">
        <span>Notifications unavailable.</span>
        <button type="button" class="notification-retry" @click="refresh()">Retry</button>
      </div>
      <div v-else-if="!data?.notifications.length" class="notification-empty" role="status">
        <span class="notification-empty-icon"><V1Icon name="shield" /></span>
        <h3>No notifications on this page.</h3>
        <p>New items that need your attention will appear here.</p>
      </div>
      <div v-else class="notification-list" aria-label="Notifications" aria-live="polite">
        <article v-for="notice in data.notifications" :key="notice.id" class="notification-row" :class="notice.readAt ? 'is-read' : 'is-unread'">
          <span class="notification-row-icon"><V1Icon :name="iconFor(notice)" /></span>
          <div class="notification-row-content">
            <div class="notification-row-title">
              <h3>{{ notificationTitle(notice) }}</h3>
              <span class="notification-read-label" :class="notice.readAt ? 'is-read' : 'is-unread'">{{ notice.readAt ? 'Read' : 'Unread' }}</span>
            </div>
            <NuxtLink class="notification-related-link" :to="notificationLink(notice)">Open related screen <span aria-hidden="true">→</span></NuxtLink>
          </div>
          <div class="notification-row-actions">
            <time>{{ formatColomboDateInput(notice.createdAt) }}</time>
            <button v-if="!notice.readAt" type="button" class="notification-read-button" :disabled="!!updating" :aria-label="`Mark as read: ${notificationTitle(notice)}`" @click="act(notice.id, 'read')">
              {{ updating === notice.id ? 'Saving…' : 'Mark as read' }}
            </button>
            <button type="button" class="notification-read-button" :disabled="!!updating" :aria-label="`Archive: ${notificationTitle(notice)}`" @click="act(notice.id, 'archive')">Archive</button>
          </div>
        </article>
      </div>
      <nav v-if="page > 1 || data?.hasNextPage" class="notification-pagination" aria-label="Notification pages">
        <span>Page {{ page }}</span>
        <div>
          <button type="button" :disabled="page === 1" @click="page--">Previous</button>
          <button type="button" :disabled="!data?.hasNextPage" @click="page++">Next</button>
        </div>
      </nav>
    </section>
  </main>
</template>

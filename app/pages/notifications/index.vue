<script setup lang="ts">
import { formatColomboDateInput } from '../../../shared/time/colombo'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Notifications | SSP Motor Trading', robots: 'noindex, nofollow' })

type Notice = {
  id: string
  eventType: 'reservation_expiry_reminder' | 'handover_review_requested' | 'handover_finalization_approval_needed' | 'sale_payment_verification_requested' | 'import_payment_verification_requested' | 'vehicle_price_approval_needed' | 'manager_sale_draft_approval_needed'
  recordReference: string
  recordId: string
  targetId: string | null
  importReference: string | null
  importStage: string | null
  createdAt: number
  readAt: number | null
}

const page = ref(1)
const { data, status, refresh } = await useFetch<{ notifications: Notice[], hasNextPage: boolean }>('/api/notifications', {
  query: { page }, server: false,
})
const updating = ref<string | null>(null)
const errorMessage = ref('')

function recordLink(notice: Notice) {
  if (notice.eventType === 'reservation_expiry_reminder') return `/reservations/${notice.recordId}`
  if (notice.eventType === 'handover_review_requested' || notice.eventType === 'handover_finalization_approval_needed') return `/handovers/${notice.recordId}`
  if (notice.eventType === 'sale_payment_verification_requested') return `/sales/${notice.targetId}`
  if (notice.eventType === 'vehicle_price_approval_needed') return `/inventory/vehicles/${notice.recordId}`
  if (notice.eventType === 'manager_sale_draft_approval_needed') return `/sales/${notice.recordId}`
  return `/imports/advances?reference=${encodeURIComponent(notice.importReference ?? '')}&stage=${notice.importStage ?? 'advance'}`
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
  <UContainer class="space-y-5 py-8">
    <h1 class="text-2xl font-semibold">Notifications</h1>
    <p class="text-sm text-muted">Updates refresh every minute while this page is active.</p>
    <SspWheelLoader v-if="status === 'pending'" inline label="Loading notifications…" />
    <div v-else-if="status === 'error'" role="alert">
      Notifications unavailable. <UButton variant="link" @click="refresh()">Retry</UButton>
    </div>
    <p v-else-if="!data?.notifications.length" role="status">No notifications on this page.</p>
    <ul v-else class="space-y-3">
      <li v-for="notice in data.notifications" :key="notice.id">
        <UCard>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p v-if="notice.eventType === 'reservation_expiry_reminder'" class="font-medium">Reservation {{ notice.recordReference }} expires soon</p>
              <p v-else-if="notice.eventType === 'handover_review_requested'" class="font-medium">Handover for sale {{ notice.recordReference }} awaits review</p>
              <p v-else-if="notice.eventType === 'handover_finalization_approval_needed'" class="font-medium">Manager finalization of sale {{ notice.recordReference }} needs CEO approval</p>
              <p v-else-if="notice.eventType === 'vehicle_price_approval_needed'" class="font-medium">Vehicle {{ notice.recordReference }} has a price proposal awaiting CEO approval</p>
              <p v-else-if="notice.eventType === 'manager_sale_draft_approval_needed'" class="font-medium">Sale {{ notice.recordReference }} needs CEO draft approval</p>
              <p v-else class="font-medium">Payment {{ notice.recordReference }} was recorded for verification</p>
              <p class="text-sm text-muted">Created {{ formatColomboDateInput(notice.createdAt) }} · {{ notice.readAt ? 'Read' : 'Unread' }}</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <UButton :to="recordLink(notice)" variant="outline">Open record</UButton>
              <UButton v-if="!notice.readAt" variant="ghost" :disabled="!!updating" @click="act(notice.id, 'read')">Mark read</UButton>
              <UButton variant="ghost" :disabled="!!updating" @click="act(notice.id, 'archive')">Archive</UButton>
            </div>
          </div>
        </UCard>
      </li>
    </ul>
    <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
    <div class="flex gap-2">
      <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
      <UButton variant="outline" :disabled="!data?.hasNextPage" @click="page++">Next</UButton>
    </div>
  </UContainer>
</template>

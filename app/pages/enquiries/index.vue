<script setup lang="ts">
import { businessTimeZone } from '../../../shared/time/colombo'
import type { EnquiryInboxPage } from '../../../shared/types/enquiry-inbox'
import { enquiryStatusLabel } from '../../utils/enquiry-status-label'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Enquiry inbox', robots: 'noindex, nofollow' })

const page = ref(1)
const enquiryOpen = ref(false)
const statusFilter = ref('all')
const channelFilter = ref<'all' | 'website' | 'phone' | 'walk-in' | 'whatsapp'>('all')
const channelOptions = [
  { label: 'All channels', value: 'all' },
  { label: 'Website', value: 'website' },
  { label: 'Phone', value: 'phone' },
  { label: 'Walk-in', value: 'walk-in' },
  { label: 'WhatsApp', value: 'whatsapp' },
]
const statusOptions = [
  { label: 'All statuses', value: 'all' },
  ...['new', 'in-follow-up', 'closed'].map(value => ({ label: enquiryStatusLabel(value), value })),
]
watch([statusFilter, channelFilter], () => {
  page.value = 1
}, { flush: 'sync' })

const { data, status, error, refresh } = await useFetch<EnquiryInboxPage>('/api/enquiries', {
  key: 'internal-enquiry-inbox',
  method: 'GET',
  query: { page, status: statusFilter, channel: channelFilter },
  server: false,
})
const channels = { 'walk-in': 'Walk-in', 'phone': 'Phone', 'website': 'Website', 'whatsapp': 'WhatsApp' }
const formatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: businessTimeZone,
})

async function showNewestEnquiry() {
  if (channelFilter.value !== 'all' || (statusFilter.value !== 'all' && statusFilter.value !== 'new')) {
    channelFilter.value = 'all'
    statusFilter.value = 'new'
    page.value = 1
    return
  }

  if (page.value === 1) await refresh()
  else page.value = 1
}
</script>

<template>
  <main class="v1-page workspace-page">
    <header class="workspace-hero workspace-hero-row">
      <div>
        <p class="eyebrow">CUSTOMER CARE</p>
        <h1>Enquiries inbox</h1>
        <p class="workspace-description">Review requests, record staff-only notes, and confirm appointment times.</p>
      </div>
      <div v-if="data && !error" class="workspace-hero-actions">
        <button type="button" class="primary-button" @click="enquiryOpen = true">New enquiry</button>
      </div>
    </header>
    <UModal v-if="data && !error" v-model:open="enquiryOpen" scrollable :dismissible="false" :close="false" title="New enquiry" :ui="{ content: 'sm:max-w-2xl' }">
      <template #body>
        <InternalEnquiryForm v-if="enquiryOpen" in-dialog @saved="showNewestEnquiry" @close="enquiryOpen = false" />
      </template>
    </UModal>
    <div v-if="data && !error" class="enquiry-toolbar is-two">
      <label>Status
        <select v-model="statusFilter" :disabled="status === 'pending'">
          <option v-for="option in statusOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </label>
      <label>Channel
        <select v-model="channelFilter" :disabled="status === 'pending'">
          <option v-for="option in channelOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </label>
    </div>
    <p v-if="status === 'idle' || status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading enquiries…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>Enquiries could not be loaded</h2>
      <p role="alert">Check your session and permissions.</p>
      <p class="reservation-empty-actions">
        <NuxtLink v-if="error.statusCode === 401" class="primary-button" to="/sign-in">Sign in</NuxtLink>
        <button v-else-if="error.statusCode !== 403" type="button" class="inventory-secondary" @click="refresh()">Try again</button>
      </p>
    </div>
    <template v-else-if="data">
      <p v-if="!data.enquiries.length" class="public-state" role="status">{{ statusFilter === 'all' && channelFilter === 'all' ? 'No enquiries on this page.' : 'No matching enquiries.' }}</p>
      <div v-else class="staff-record-list is-grid">
        <NuxtLink v-for="enquiry in data.enquiries" :key="enquiry.id" :to="`/enquiries/${enquiry.id}`" class="staff-record">
          <span class="enquiry-record-head"><strong>{{ enquiry.name }}</strong><b>{{ enquiryStatusLabel(enquiry.status) }}</b></span>
          <span>{{ channels[enquiry.channel] }}</span>
          <small>{{ enquiry.reference }} · <time :datetime="new Date(enquiry.createdAt).toISOString()">{{ formatter.format(enquiry.createdAt) }}</time></small>
        </NuxtLink>
      </div>
      <nav v-if="page > 1 || data.hasNextPage" class="inventory-pagination" aria-label="Enquiry inbox pages">
        <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
        <span>Page {{ page }}</span>
        <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</button>
      </nav>
    </template>
  </main>
</template>

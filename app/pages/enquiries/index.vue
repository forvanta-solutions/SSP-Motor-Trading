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
  <main class="mx-auto max-w-4xl space-y-5 px-4 py-10">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold">Enquiry inbox</h1>
      <UModal v-if="data && !error" v-model:open="enquiryOpen" scrollable :dismissible="false" :close="false" title="New enquiry" :ui="{ content: 'sm:max-w-2xl' }">
        <UButton>New enquiry</UButton>
        <template #body>
          <InternalEnquiryForm v-if="enquiryOpen" in-dialog @saved="showNewestEnquiry" @close="enquiryOpen = false" />
        </template>
      </UModal>
    </div>
    <div v-if="data && !error" class="flex flex-wrap gap-3">
      <UFormField label="Filter by status">
        <USelect v-model="statusFilter" :items="statusOptions" :disabled="status === 'pending'" />
      </UFormField>
      <UFormField label="Filter by channel">
        <USelect v-model="channelFilter" :items="channelOptions" :disabled="status === 'pending'" />
      </UFormField>
    </div>
    <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading enquiries…" />
    <div v-else-if="error" class="space-y-3">
      <p role="alert">Enquiries could not be loaded. Check your session and permissions.</p>
      <UButton v-if="error.statusCode === 401" to="/sign-in">Sign in</UButton>
      <UButton v-else-if="error.statusCode !== 403" variant="outline" @click="refresh()">Try again</UButton>
    </div>
    <template v-else-if="data">
      <p v-if="!data.enquiries.length" role="status">{{ statusFilter === 'all' && channelFilter === 'all' ? 'No enquiries on this page.' : 'No enquiries match these filters.' }}</p>
      <ul v-else class="divide-y divide-default">
        <li v-for="enquiry in data.enquiries" :key="enquiry.id" class="flex flex-wrap justify-between gap-2 py-3">
          <div class="min-w-0">
            <NuxtLink :to="`/enquiries/${enquiry.id}`" class="break-words font-medium text-primary underline">{{ enquiry.name }}</NuxtLink>
            <p class="text-sm">{{ enquiry.reference }} · {{ channels[enquiry.channel] }}</p>
            <p class="text-sm">{{ enquiryStatusLabel(enquiry.status) }}</p>
          </div>
          <time class="text-sm" :datetime="new Date(enquiry.createdAt).toISOString()">{{ formatter.format(enquiry.createdAt) }}</time>
        </li>
      </ul>
      <nav v-if="page > 1 || data.hasNextPage" class="flex items-center gap-3" aria-label="Enquiry inbox pages">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</UButton>
      </nav>
    </template>
  </main>
</template>

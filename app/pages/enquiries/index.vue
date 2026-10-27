<script setup lang="ts">
import { businessTimeZone } from '../../../shared/time/colombo'
import type { EnquiryInboxPage } from '../../../shared/types/enquiry-inbox'
import { enquiryStatusLabel } from '../../utils/enquiry-status-label'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Enquiry inbox', robots: 'noindex, nofollow' })

const page = ref(1)
const { data, status, error, refresh } = await useFetch<EnquiryInboxPage>('/api/enquiries', {
  key: 'internal-enquiry-inbox',
  method: 'GET',
  query: { page },
  server: false,
})
const channels = { 'walk-in': 'Walk-in', 'phone': 'Phone', 'website': 'Website', 'whatsapp': 'WhatsApp' }
const formatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: businessTimeZone,
})

async function showNewestEnquiry() {
  if (page.value === 1) await refresh()
  else page.value = 1
}
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-5 px-4 py-10">
    <h1 class="text-2xl font-semibold">Enquiry inbox</h1>
    <InternalEnquiryForm v-if="data && !error" @saved="showNewestEnquiry" />
    <p v-if="status === 'idle' || status === 'pending'" role="status">Loading enquiries…</p>
    <div v-else-if="error" class="space-y-3">
      <p role="alert">Enquiries could not be loaded. Check your session and permissions.</p>
      <UButton v-if="error.statusCode === 401" to="/sign-in">Sign in</UButton>
      <UButton v-else-if="error.statusCode !== 403" variant="outline" @click="refresh()">Try again</UButton>
    </div>
    <template v-else-if="data">
      <p v-if="!data.enquiries.length" role="status">No enquiries on this page.</p>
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

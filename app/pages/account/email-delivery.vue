<script setup lang="ts">
import { businessTimeZone } from '../../../shared/time/colombo'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Email delivery | SSP Motor Trading', robots: 'noindex, nofollow' })

type Attempt = {
  id: string
  requestedAt: number
  resolvedAt: number | null
  status: 'claimed' | 'accepted' | 'uncertain'
  providerMessageId: string | null
}

const page = ref(1)
const filter = ref<'all' | Attempt['status']>('uncertain')
const options = [
  { label: 'Uncertain', value: 'uncertain' },
  { label: 'Claimed', value: 'claimed' },
  { label: 'Accepted', value: 'accepted' },
  { label: 'All', value: 'all' },
]
const { data, status, refresh } = await useFetch<{ attempts: Attempt[], hasNextPage: boolean }>('/api/account/email-delivery', {
  query: { page, status: filter }, server: false,
})
watch(filter, () => { page.value = 1 })
const formatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: businessTimeZone,
})
</script>

<template>
  <UContainer class="space-y-5 py-8">
    <h1 class="text-2xl font-semibold">Appointment email delivery</h1>
    <p class="text-sm text-muted">Technical status only. Reconcile uncertain sends with Brevo before anyone retries.</p>
    <UFormField label="Delivery status" class="max-w-48">
      <USelect v-model="filter" :items="options" />
    </UFormField>
    <p v-if="status === 'pending'" role="status">Loading delivery attempts…</p>
    <div v-else-if="status === 'error'" role="alert">
      Delivery status unavailable. <UButton variant="link" @click="refresh()">Retry</UButton>
    </div>
    <p v-else-if="!data?.attempts.length" role="status">No attempts match this filter.</p>
    <ul v-else class="space-y-3">
      <li v-for="attempt in data.attempts" :key="attempt.id">
        <UCard>
          <p class="font-medium capitalize">{{ attempt.status }}</p>
          <p class="break-all text-sm">Attempt {{ attempt.id }}</p>
          <p class="text-sm text-muted">Requested {{ formatter.format(attempt.requestedAt) }} (Sri Lanka)</p>
          <p v-if="attempt.resolvedAt" class="text-sm text-muted">Resolved {{ formatter.format(attempt.resolvedAt) }} (Sri Lanka)</p>
          <p v-if="attempt.providerMessageId" class="break-all text-sm">Brevo acceptance ID: {{ attempt.providerMessageId }}</p>
        </UCard>
      </li>
    </ul>
    <div class="flex gap-2">
      <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
      <UButton variant="outline" :disabled="!data?.hasNextPage" @click="page++">Next</UButton>
    </div>
  </UContainer>
</template>

<script setup lang="ts">
import { publicImportTrackingSchema } from '../../shared/validation/public-import-tracking'

definePageMeta({ layout: 'public' })
useSeoMeta({ title: 'Track your import | SSP Motor Trading', robots: 'noindex, nofollow' })

const { data: config } = await useFetch('/api/public/turnstile-config')
const reference = ref('')
const phone = ref('')
const turnstileToken = ref('')
const verificationAttempt = ref(0)
const loading = ref(false)
const error = ref('')
const tracking = ref<{
  reference: string
  vehicle: { make: string, model: string, manufactureYear: number | null } | null
  milestones: string[]
} | null>(null)

async function lookup() {
  error.value = ''
  tracking.value = null
  const input = publicImportTrackingSchema.safeParse({
    reference: reference.value, phone: phone.value, turnstileToken: turnstileToken.value,
  })
  if (!input.success) {
    error.value = 'Enter your import reference and phone number, then complete verification.'
    return
  }
  loading.value = true
  try {
    tracking.value = await $fetch('/api/public/import-tracking', { method: 'POST', body: input.data })
  } catch {
    error.value = 'Tracking unavailable for these details.'
  } finally {
    turnstileToken.value = ''
    verificationAttempt.value++
    loading.value = false
  }
}
</script>

<template>
  <UContainer class="max-w-2xl space-y-6 py-12 sm:py-16">
    <div class="space-y-3">
      <h1 class="text-4xl font-semibold tracking-tight">Track your import</h1>
      <p class="text-[#52615a]">Enter the IMP reference and phone number on your customer record.</p>
    </div>
    <form class="space-y-5" @submit.prevent="lookup">
      <UFormField label="Import reference" required>
        <UInput v-model="reference" :maxlength="15" autocomplete="off" placeholder="IMP-YYYY-NNNNNN" />
      </UFormField>
      <UFormField label="Customer phone number" required>
        <UInput v-model="phone" :maxlength="40" type="tel" autocomplete="tel" />
      </UFormField>
      <PublicTurnstile v-if="config?.siteKey" :key="verificationAttempt" :site-key="config.siteKey" @token="turnstileToken = $event" />
      <p v-else role="status">Import tracking verification is unavailable.</p>
      <p v-if="error" role="alert" class="text-red-700">{{ error }}</p>
      <UButton type="submit" :loading="loading" :disabled="!config?.siteKey || !turnstileToken">View progress</UButton>
    </form>
    <section v-if="tracking" aria-label="Import progress" class="space-y-4 rounded-xl bg-[#e9ece5] p-6">
      <h2 class="text-xl font-semibold">{{ tracking.reference }}</h2>
      <p v-if="tracking.vehicle">
        {{ tracking.vehicle.make }} {{ tracking.vehicle.model }}<span v-if="tracking.vehicle.manufactureYear"> · {{ tracking.vehicle.manufactureYear }}</span>
      </p>
      <p v-else>Vehicle details will appear after purchase.</p>
      <ol class="list-inside list-decimal space-y-2">
        <li v-for="milestone in tracking.milestones" :key="milestone">{{ milestone }}</li>
      </ol>
    </section>
  </UContainer>
</template>

<script setup lang="ts">
import { publicImportRequestSchema } from '../../shared/validation/public-import-request'

definePageMeta({ layout: 'public' })
useSeoMeta({ title: 'Request a vehicle import | SSP Motor Trading', description: 'Tell SSP Motor Trading about the vehicle you want to import.' })

const { data: config } = await useFetch('/api/public/turnstile-config')
const name = ref('')
const phone = ref('')
const email = ref('')
const vehicleRequirements = ref('')
const message = ref('')
const consent = ref(false)
const turnstileToken = ref('')
const verificationAttempt = ref(0)
const saving = ref(false)
const error = ref('')
const reference = ref('')

async function submit() {
  error.value = ''
  const input = publicImportRequestSchema.safeParse({
    name: name.value, phone: phone.value, email: email.value,
    vehicleRequirements: vehicleRequirements.value, message: message.value,
    consent: consent.value, turnstileToken: turnstileToken.value,
  })
  if (!input.success) {
    error.value = 'Enter your contact details, vehicle requirements, message, consent, and complete verification.'
    return
  }
  if (saving.value) return
  saving.value = true
  try {
    const result = await $fetch('/api/public/import-requests', { method: 'POST', body: input.data })
    reference.value = result.reference
  } catch {
    error.value = 'Your request could not be confirmed. Complete verification again before retrying.'
    turnstileToken.value = ''
    verificationAttempt.value++
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UContainer class="max-w-2xl space-y-6 py-12 sm:py-16">
    <div class="space-y-3">
      <h1 class="text-4xl font-semibold tracking-tight">Request a vehicle import</h1>
      <p class="text-[#52615a]">Tell us about the vehicle you are looking for. Our team will review your request.</p>
    </div>
    <div v-if="reference" role="status" class="rounded-xl bg-[#e9ece5] p-6">
      <p class="font-semibold">Your import request was received.</p>
      <p>Enquiry reference: {{ reference }}</p>
    </div>
    <form v-else class="space-y-5" @submit.prevent="submit">
      <UFormField label="Name" required><UInput v-model="name" :maxlength="150" /></UFormField>
      <UFormField label="Phone"><UInput v-model="phone" :maxlength="40" type="tel" /></UFormField>
      <UFormField label="Email"><UInput v-model="email" :maxlength="254" type="email" /></UFormField>
      <p class="text-sm text-[#52615a]">Provide a phone number or email address so we can respond.</p>
      <UFormField label="Vehicle requirements" required>
        <UTextarea v-model="vehicleRequirements" :maxlength="2000" placeholder="Make, model, year, or other preferences" />
      </UFormField>
      <UFormField label="Message" required><UTextarea v-model="message" :maxlength="500" /></UFormField>
      <label class="flex items-start gap-3 text-sm">
        <input v-model="consent" type="checkbox" class="mt-1">
        <span>I agree that SSP Motor Trading may use my contact details to respond to this request.</span>
      </label>
      <PublicTurnstile v-if="config?.siteKey" :key="verificationAttempt" :site-key="config.siteKey" @token="turnstileToken = $event" />
      <p v-else role="status">Import request verification is unavailable.</p>
      <p v-if="error" role="alert" class="text-red-700">{{ error }}</p>
      <UButton type="submit" :loading="saving" :disabled="!config?.siteKey || !turnstileToken || !consent">Send request</UButton>
    </form>
  </UContainer>
</template>

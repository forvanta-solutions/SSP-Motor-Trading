<script setup lang="ts">
import { publicEnquirySchema } from '../../shared/validation/public-enquiry'

definePageMeta({ layout: 'public' })
useSeoMeta({ title: 'Enquire | SSP Motor Trading', description: 'Send SSP Motor Trading a vehicle enquiry.' })

const route = useRoute()
const vehicleReference = typeof route.query.vehicle === 'string' && /^VEH-\d{4}-\d{6}$/.test(route.query.vehicle)
  ? route.query.vehicle : undefined
const { data: config } = await useFetch('/api/public/turnstile-config')
const name = ref('')
const phone = ref('')
const email = ref('')
const message = ref('')
const consent = ref(false)
const turnstileToken = ref('')
const verificationAttempt = ref(0)
const saving = ref(false)
const error = ref('')
const reference = ref('')

async function submit() {
  error.value = ''
  const input = publicEnquirySchema.safeParse({
    name: name.value, phone: phone.value, email: email.value, message: message.value,
    vehicleReference, consent: consent.value, turnstileToken: turnstileToken.value,
  })
  if (!input.success) {
    error.value = 'Enter your name, phone or email, message, consent, and complete verification.'
    return
  }
  if (saving.value) return
  saving.value = true
  try {
    const result = await $fetch('/api/public/enquiries', { method: 'POST', body: input.data })
    reference.value = result.reference
  } catch {
    error.value = 'Your enquiry could not be confirmed. Please complete verification again before retrying.'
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
      <h1 class="text-4xl font-semibold tracking-tight">Enquire</h1>
      <p class="text-[#52615a]">Tell us what you are looking for. Our team will review your message.</p>
    </div>
    <div v-if="reference" role="status" class="rounded-xl bg-[#e9ece5] p-6">
      <p class="font-semibold">Your enquiry was received.</p>
      <p>Reference: {{ reference }}</p>
    </div>
    <form v-else class="space-y-5" @submit.prevent="submit">
      <p v-if="vehicleReference" class="text-sm">Vehicle: {{ vehicleReference }}</p>
      <UFormField label="Name" required><UInput v-model="name" :maxlength="150" /></UFormField>
      <UFormField label="Phone"><UInput v-model="phone" :maxlength="40" type="tel" /></UFormField>
      <UFormField label="Email"><UInput v-model="email" :maxlength="254" type="email" /></UFormField>
      <p class="text-sm text-[#52615a]">Provide a phone number or email address so we can respond.</p>
      <UFormField label="Message" required><UTextarea v-model="message" :maxlength="500" /></UFormField>
      <label class="flex items-start gap-3 text-sm">
        <input v-model="consent" type="checkbox" class="mt-1">
        <span>I agree that SSP Motor Trading may use my contact details to respond to this enquiry.</span>
      </label>
      <PublicTurnstile v-if="config?.siteKey" :key="verificationAttempt" :site-key="config.siteKey" @token="turnstileToken = $event" />
      <p v-else role="status">Enquiry verification is unavailable.</p>
      <p v-if="error" role="alert" class="text-red-700">{{ error }}</p>
      <UButton type="submit" :loading="saving" :disabled="!config?.siteKey || !turnstileToken || !consent">Send enquiry</UButton>
    </form>
  </UContainer>
</template>

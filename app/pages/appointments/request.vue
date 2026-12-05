<script setup lang="ts">
import { publicAppointmentSchema } from '../../../shared/validation/public-appointment'

definePageMeta({ layout: 'public' })
useSeoMeta({ title: 'Visit SSP Motor Trading', description: 'Request a showroom visit or vehicle test drive.' })

const route = useRoute()
const selectedVehicle = typeof route.query.vehicle === 'string' && /^VEH-\d{4}-\d{6}$/.test(route.query.vehicle)
  ? route.query.vehicle : undefined
const { data: config } = await useFetch('/api/public/turnstile-config')
const kind = ref<'showroom' | 'test_drive'>(selectedVehicle ? 'test_drive' : 'showroom')
const name = ref('')
const phone = ref('')
const email = ref('')
const preferredLocal = ref('')
const notes = ref('')
const consent = ref(false)
const turnstileToken = ref('')
const verificationAttempt = ref(0)
const saving = ref(false)
const error = ref('')
const reference = ref('')

async function submit() {
  error.value = ''
  const preferredAt = preferredLocal.value ? new Date(`${preferredLocal.value}:00+05:30`) : null
  if (!preferredAt || Number.isNaN(preferredAt.getTime())) {
    error.value = 'Choose a preferred Sri Lanka date and time.'
    return
  }
  const input = publicAppointmentSchema.safeParse({
    kind: kind.value, name: name.value, phone: phone.value, email: email.value,
    preferredAt: preferredAt.toISOString(),
    vehicleReference: kind.value === 'test_drive' ? selectedVehicle : undefined,
    notes: notes.value, consent: consent.value, turnstileToken: turnstileToken.value,
  })
  if (!input.success) {
    error.value = 'Enter your contact details, a future visit time, consent, and complete verification.'
    return
  }
  if (saving.value) return
  saving.value = true
  try {
    const result = await $fetch('/api/public/appointments', { method: 'POST', body: input.data })
    reference.value = result.reference
  } catch {
    error.value = 'The request could not be confirmed. Complete verification again before retrying.'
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
      <h1 class="text-4xl font-semibold tracking-tight">Plan a visit</h1>
      <p class="text-[#52615a]">Request a showroom visit or test drive. Our team will review availability and contact you.</p>
    </div>
    <div v-if="reference" role="status" class="rounded-xl bg-[#e9ece5] p-6">
      <p class="font-semibold">Your request was received. It is awaiting review.</p>
      <p>Reference: {{ reference }}</p>
    </div>
    <form v-else class="space-y-5" @submit.prevent="submit">
      <UFormField label="Visit type" required>
        <select v-model="kind" class="w-full rounded-md border border-[#b5beb4] bg-white px-3 py-2">
          <option value="showroom">Showroom visit</option>
          <option value="test_drive">Test drive</option>
        </select>
      </UFormField>
      <p v-if="kind === 'test_drive' && selectedVehicle" class="text-sm">Vehicle: {{ selectedVehicle }}</p>
      <p v-else-if="kind === 'test_drive'" class="text-sm">Choose a vehicle from the <NuxtLink to="/vehicles" class="underline">catalogue</NuxtLink> first.</p>
      <UFormField label="Name" required><UInput v-model="name" :maxlength="150" /></UFormField>
      <UFormField label="Phone"><UInput v-model="phone" :maxlength="40" type="tel" /></UFormField>
      <UFormField label="Email"><UInput v-model="email" :maxlength="254" type="email" /></UFormField>
      <p class="text-sm text-[#52615a]">Provide a phone number or email address so we can respond.</p>
      <UFormField label="Preferred date and time (Sri Lanka)" required>
        <UInput v-model="preferredLocal" type="datetime-local" />
      </UFormField>
      <UFormField label="Notes"><UTextarea v-model="notes" :maxlength="500" /></UFormField>
      <label class="flex items-start gap-3 text-sm">
        <input v-model="consent" type="checkbox" class="mt-1">
        <span>I agree that SSP Motor Trading may use my contact details to respond to this request.</span>
      </label>
      <PublicTurnstile v-if="config?.siteKey" :key="verificationAttempt" :site-key="config.siteKey" @token="turnstileToken = $event" />
      <p v-else role="status">Visit verification is unavailable.</p>
      <p v-if="error" role="alert" class="text-red-700">{{ error }}</p>
      <UButton type="submit" :loading="saving" :disabled="!config?.siteKey || !turnstileToken || !consent">Send request</UButton>
    </form>
  </UContainer>
</template>

<script setup lang="ts">
import { publicImportTrackingSchema } from '../../shared/validation/public-import-tracking'
import { importMilestones } from '../../shared/imports/milestones'

definePageMeta({ layout: 'public' })
useSeoMeta({ title: 'Track your vehicle | SSP Motor Trading', robots: 'noindex, nofollow' })

const { data: config } = await useFetch('/api/public/turnstile-config')
const company = useRuntimeConfig().public.company as { phone?: string, whatsapp?: string }
const phoneLink = company.phone ? `tel:${company.phone.replace(/[^\d+]/g, '')}` : ''
const whatsappDigits = (company.whatsapp || '').replace(/\D/g, '')
const whatsappLink = whatsappDigits ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent('Hi SSP, I need help finding my import reference.')}` : ''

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
  const input = publicImportTrackingSchema.safeParse({
    reference: reference.value, phone: phone.value, turnstileToken: turnstileToken.value,
  })
  if (!input.success) {
    const issue = input.error.issues[0]?.path[0]
    error.value = issue === 'reference'
      ? 'Enter the import reference as it appears on your receipt, for example IMP-2026-000087.'
      : issue === 'phone' ? 'Enter the phone number you gave us.' : 'Please complete the security check.'
    return
  }
  loading.value = true
  try {
    tracking.value = await $fetch('/api/public/import-tracking', { method: 'POST', body: input.data })
  } catch {
    tracking.value = null
    error.value = 'We couldn\'t find an import with these details. Check the reference and phone number, or contact us.'
  } finally {
    turnstileToken.value = ''
    verificationAttempt.value++
    loading.value = false
  }
}

// The API returns the milestones already reached; show all seven so the customer sees what is still to come.
const steps = computed(() => {
  const reached = new Set(tracking.value?.milestones ?? [])
  return importMilestones.map(([, label]) => ({ label, done: reached.has(label) }))
})
const doneCount = computed(() => steps.value.filter(step => step.done).length)
const currentIndex = computed(() => {
  let last = -1
  steps.value.forEach((step, index) => { if (step.done) last = index })
  return last
})
</script>

<template>
  <div class="bg-ssp-paper">
    <div class="ssp-page-head -mt-[4.75rem] pt-[4.75rem] text-white sm:-mt-24 sm:pt-24">
      <section class="mx-auto flex max-w-[1200px] flex-col gap-3 px-6 pt-10 pb-12 sm:pt-12 sm:pb-14">
        <nav aria-label="Breadcrumb" class="mb-1 text-sm text-[#b9bec5]">
          <NuxtLink to="/" class="hover:text-white">Home</NuxtLink> / Track vehicle
        </nav>
        <h1 class="font-display text-[clamp(2.75rem,5.2vw,4.4rem)] leading-[0.95] font-bold tracking-[-0.02em]">Track your vehicle</h1>
        <p class="max-w-[660px] leading-relaxed text-[#b9bec5]">Enter the import reference from your receipt and the phone number you gave us to see where your vehicle is.</p>
      </section>
    </div>

    <section class="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 pt-6 pb-16 lg:flex-row lg:items-start">
      <div class="flex flex-col gap-5 lg:w-[380px] lg:shrink-0">
        <form class="flex flex-col gap-4 rounded-[20px] border border-ssp-line bg-white p-7" novalidate @submit.prevent="lookup">
          <label class="flex flex-col gap-1.5 text-[13px] font-semibold text-ssp-muted">
            Import reference
            <input v-model="reference" maxlength="15" autocomplete="off" autocapitalize="characters" placeholder="IMP-2026-000087" class="min-h-12 rounded-[10px] border border-[#cfd3d8] px-3 text-base text-ssp-ink uppercase placeholder:normal-case focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ssp-red">
          </label>
          <label class="flex flex-col gap-1.5 text-[13px] font-semibold text-ssp-muted">
            Phone number
            <input v-model="phone" type="tel" maxlength="40" autocomplete="tel" placeholder="07X XXX XXXX" class="min-h-12 rounded-[10px] border border-[#cfd3d8] px-3 text-base text-ssp-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ssp-red">
          </label>
          <PublicTurnstile v-if="config?.siteKey" :key="verificationAttempt" :site-key="config.siteKey" @token="turnstileToken = $event" />
          <p v-else role="status" class="rounded-[10px] bg-ssp-paper px-3 py-2.5 text-sm text-ssp-muted">Online tracking is unavailable right now. Please call us for an update.</p>
          <p v-if="error" role="alert" class="rounded-[10px] bg-[#fdecee] px-3 py-2.5 text-sm text-[#7a0d19]">{{ error }}</p>
          <button type="submit" :disabled="!config?.siteKey || loading" class="flex min-h-[50px] items-center justify-center gap-2.5 rounded-full bg-ssp-red font-semibold text-white hover:bg-ssp-red-dark disabled:opacity-50">
            <SspWheelLoader v-if="loading" size="sm" label="Checking" />
            {{ loading ? 'Checking…' : 'View progress' }}
          </button>
        </form>
        <p v-if="whatsappLink" class="text-sm text-ssp-muted">Lost your reference? <a :href="whatsappLink" target="_blank" rel="noopener" class="font-semibold text-ssp-ink underline underline-offset-2">Ask us on WhatsApp</a></p>
      </div>

      <div class="flex min-w-0 flex-1 flex-col gap-6 rounded-[20px] border border-ssp-line bg-white p-8" aria-live="polite">
        <template v-if="tracking">
          <div class="flex flex-col gap-1.5">
            <span class="text-[13px] text-ssp-muted">{{ tracking.reference }}</span>
            <h2 class="font-display text-[28px] font-bold">
              <template v-if="tracking.vehicle">{{ tracking.vehicle.make }} {{ tracking.vehicle.model }}<template v-if="tracking.vehicle.manufactureYear"> · {{ tracking.vehicle.manufactureYear }}</template></template>
              <template v-else>Your import</template>
            </h2>
            <span v-if="currentIndex >= 0" class="self-start rounded-full bg-[#fdecee] px-3 py-1 text-[13px] font-semibold text-[#8e0c22]">
              Step {{ currentIndex + 1 }} of {{ steps.length }} · {{ steps[currentIndex]!.label }}
            </span>
            <p v-if="!tracking.vehicle" class="text-sm text-ssp-muted">Vehicle details will appear once it is purchased.</p>
          </div>
          <div role="progressbar" aria-label="Import progress" :aria-valuemin="0" :aria-valuemax="steps.length" :aria-valuenow="doneCount" class="h-2 overflow-hidden rounded-full bg-[#efede8]">
            <div class="h-full rounded-full bg-ssp-red transition-[width] duration-700 motion-reduce:transition-none" :style="{ width: `${(doneCount / steps.length) * 100}%` }" />
          </div>
          <ol class="flex flex-col">
            <li v-for="(step, index) in steps" :key="step.label" class="flex gap-4">
              <div class="flex flex-col items-center">
                <span
                  class="flex size-7 items-center justify-center rounded-full border-2 text-white"
                  :class="step.done ? 'border-ssp-red bg-ssp-red' : 'border-[#c9c5bc] bg-white'">
                  <svg v-if="step.done && index !== currentIndex" aria-hidden="true" viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                </span>
                <span v-if="index < steps.length - 1" class="min-h-5 w-0.5 flex-1" :class="index < currentIndex ? 'bg-ssp-red' : 'bg-ssp-line'" />
              </div>
              <div class="flex flex-col gap-0.5 pb-5">
                <strong :class="step.done ? 'text-ssp-ink' : 'text-ssp-muted'">{{ step.label }}</strong>
                <span class="text-sm text-ssp-muted">
                  {{ index === currentIndex ? 'Latest update' : step.done ? 'Done' : index === currentIndex + 1 ? 'Next step' : '' }}
                  <span v-if="step.done" class="sr-only">(completed)</span>
                </span>
              </div>
            </li>
          </ol>
          <p class="rounded-xl bg-ssp-paper px-4 py-3.5 text-sm text-ssp-muted">
            We will call you when the vehicle reaches our branch.
            <template v-if="phoneLink">Questions? Call <a :href="phoneLink" class="font-semibold text-ssp-ink underline underline-offset-2">{{ company.phone }}</a>.</template>
          </p>
        </template>
        <div v-else class="flex min-h-[340px] flex-col items-center justify-center gap-3 text-center">
          <svg aria-hidden="true" viewBox="0 0 48 48" class="size-14 text-[#c9c5bc]" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 30h4l4-10h20l6 10h6v6h-4" /><circle cx="14" cy="36" r="4" /><circle cx="34" cy="36" r="4" /><path d="M18 36h12" /></svg>
          <h2 class="font-display text-xl font-bold">Your import progress shows here</h2>
          <p class="max-w-sm text-ssp-muted">Seven steps, from confirming your order in Japan to the car arriving at our branch.</p>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { publicEnquirySchema } from '../../shared/validation/public-enquiry'
import { customerPhoneSchema } from '../../shared/validation/customer-identity'

definePageMeta({ layout: 'public' })
useSeoMeta({
  title: 'Contact us | SSP Motor Trading',
  description: 'Call, message on WhatsApp or visit SSP Motor Trading. Open every day.',
})

const company = useRuntimeConfig().public.company as {
  phone?: string
  whatsapp?: string
  email?: string
  address?: string
  hours?: string
}

const phoneDigits = (company.phone ?? '').replace(/[^\d+]/g, '')
const phoneHref = /^\+?\d{7,15}$/.test(phoneDigits) ? `tel:${phoneDigits}` : ''
const whatsappDigits = (company.whatsapp ?? '').replace(/\D/g, '')
const whatsappHref = /^\d{7,15}$/.test(whatsappDigits)
  ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent('Hello SSP Motor Trading, I would like to ask about a vehicle.')}`
  : ''
const email = company.email?.trim() ?? ''
const emailHref = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? `mailto:${email}` : ''
const directionsHref = company.address
  ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`SSP Motor Trading, ${company.address}`)}`
  : ''
const phoneLabel = whatsappHref && phoneHref ? 'Telephone and WhatsApp' : 'Telephone'

const route = useRoute()
const { data: config } = await useFetch('/api/public/turnstile-config')
const form = reactive({
  name: '',
  phone: '',
  email: '',
  vehicleReference: typeof route.query.vehicle === 'string' ? route.query.vehicle : '',
  message: '',
  consent: false,
})
const errors = ref<Record<string, string>>({})
const turnstileToken = ref('')
const verificationAttempt = ref(0)
const saving = ref(false)
const submitError = ref('')
const reference = ref('')

function validate() {
  const found: Record<string, string> = {}
  if (!form.name.trim()) found.name = 'Enter your name.'
  const phone = customerPhoneSchema.safeParse(form.phone)
  if (!form.phone.trim()) found.phone = 'Enter a phone number so we can call you back.'
  else if (!phone.success) found.phone = phone.error.issues[0]?.message ?? 'Enter a valid phone number.'
  if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) found.email = 'Enter a valid email address, or leave it empty.'
  const vehicle = form.vehicleReference.trim().toUpperCase()
  if (vehicle && !/^VEH-\d{4}-\d{6}$/.test(vehicle)) found.vehicleReference = 'Use the reference shown on the vehicle page, like VEH-2026-000101, or leave it empty.'
  if (!form.consent) found.consent = 'Tick the box so we can contact you.'
  errors.value = found
  return Object.keys(found).length === 0
}

async function submit() {
  submitError.value = ''
  if (!validate()) {
    await nextTick()
    document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    return
  }
  const vehicle = form.vehicleReference.trim().toUpperCase()
  const input = publicEnquirySchema.safeParse({
    name: form.name,
    phone: form.phone,
    email: form.email,
    message: form.message.trim() || 'Please call me back.',
    vehicleReference: vehicle || undefined,
    consent: form.consent,
    turnstileToken: turnstileToken.value,
  })
  if (!input.success) {
    submitError.value = turnstileToken.value ? 'Please check your details and try again.' : 'Please complete the security check below.'
    return
  }
  if (saving.value) return
  saving.value = true
  try {
    const result = await $fetch('/api/public/enquiries', { method: 'POST', body: input.data })
    reference.value = result.reference
  } catch {
    submitError.value = vehicle
      ? 'We couldn\'t send your message. Check the vehicle reference, complete the security check again and retry.'
      : 'We couldn\'t send your message. Please complete the security check again and retry.'
    turnstileToken.value = ''
    verificationAttempt.value++
  } finally {
    saving.value = false
  }
}

function startAgain() {
  Object.assign(form, { vehicleReference: '', message: '' })
  reference.value = ''
  turnstileToken.value = ''
  verificationAttempt.value++
}

const fieldClass = (key: string) => [
  'min-h-12 w-full rounded-xl border bg-white px-3.5 text-base text-ssp-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ssp-red',
  errors.value[key] ? 'border-ssp-red' : 'border-[#cfd3d8]',
]
const labelClass = 'flex flex-col gap-1.5 text-[13px] font-semibold text-ssp-muted'
</script>

<template>
  <div class="bg-ssp-paper">
    <div class="ssp-page-head -mt-[4.75rem] pt-[4.75rem] text-white sm:-mt-24 sm:pt-24">
      <section class="mx-auto flex max-w-[1200px] flex-col gap-3 px-6 pt-10 pb-12 sm:pt-12 sm:pb-14">
        <nav aria-label="Breadcrumb" class="mb-1 text-sm text-[#b9bec5]">
          <NuxtLink to="/" class="hover:text-white">Home</NuxtLink> / Contact
        </nav>
        <h1 class="font-display text-[clamp(2.75rem,5.2vw,4.4rem)] leading-[0.95] font-bold tracking-[-0.02em]">Contact us</h1>
        <p class="max-w-[660px] leading-relaxed text-[#b9bec5]">Call, message us on WhatsApp, or visit the showroom. We are open every day.</p>
      </section>
    </div>

    <section class="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 pt-6 pb-16 lg:flex-row lg:items-start">
      <div class="flex flex-col gap-5 lg:w-[440px] lg:shrink-0">
        <div v-if="whatsappHref || phoneHref" class="grid grid-cols-2 gap-3">
          <a v-if="whatsappHref" :href="whatsappHref" target="_blank" rel="noopener" class="flex min-h-14 items-center justify-center gap-2.5 rounded-2xl bg-[#1FA855] font-semibold text-white hover:bg-[#178a45]" :class="phoneHref ? '' : 'col-span-2'">
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12z" /></svg>
            WhatsApp
          </a>
          <a v-if="phoneHref" :href="phoneHref" class="flex min-h-14 items-center justify-center gap-2.5 rounded-2xl bg-ssp-red font-semibold text-white hover:bg-ssp-red-dark" :class="whatsappHref ? '' : 'col-span-2'">
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>
            Call us
          </a>
        </div>

        <dl class="flex flex-col divide-y divide-ssp-line rounded-3xl border border-ssp-line bg-white px-6">
          <div v-if="company.phone" class="py-4">
            <dt class="text-[13px] font-semibold text-ssp-muted">{{ phoneLabel }}</dt>
            <dd class="mt-1 text-lg font-semibold">
              <a v-if="phoneHref" :href="phoneHref" class="hover:text-ssp-red">{{ company.phone }}</a>
              <span v-else>{{ company.phone }}</span>
            </dd>
          </div>
          <div v-if="emailHref" class="py-4">
            <dt class="text-[13px] font-semibold text-ssp-muted">Email</dt>
            <dd class="mt-1 font-semibold break-all"><a :href="emailHref" class="underline underline-offset-4 hover:text-ssp-red">{{ email }}</a></dd>
          </div>
          <div v-if="company.address" class="py-4">
            <dt class="text-[13px] font-semibold text-ssp-muted">Showroom</dt>
            <dd class="mt-1 font-semibold whitespace-pre-line">{{ company.address }}</dd>
          </div>
          <div v-if="company.hours" class="py-4">
            <dt class="text-[13px] font-semibold text-ssp-muted">Opening hours</dt>
            <dd class="mt-1 font-semibold whitespace-pre-line">{{ company.hours }}</dd>
          </div>
        </dl>

        <a v-if="directionsHref" :href="directionsHref" target="_blank" rel="noopener" class="group relative block h-[220px] overflow-hidden rounded-3xl bg-ssp-ink" aria-label="Open the showroom in Google Maps">
          <svg aria-hidden="true" class="absolute inset-0 size-full" viewBox="0 0 440 220" preserveAspectRatio="xMidYMid slice">
            <rect width="440" height="220" fill="#1b1e22" />
            <g stroke="#2a2e34" stroke-width="10" fill="none">
              <path d="M-10 70 H460" /><path d="M-10 165 H460" /><path d="M90 -10 V230" /><path d="M330 -10 V230" />
            </g>
            <path d="M-20 205 C 120 150, 200 120, 460 40" stroke="#3a3f46" stroke-width="22" fill="none" />
            <path d="M-20 205 C 120 150, 200 120, 460 40" stroke="#4b5159" stroke-width="2" stroke-dasharray="10 10" fill="none" />
            <g transform="translate(220 112)">
              <circle r="26" fill="#D4192C" opacity="0.18" />
              <path d="M0 8 C -9 -2, -12 -8, -12 -14 A 12 12 0 0 1 12 -14 C 12 -8, 9 -2, 0 8 Z" fill="#D4192C" />
              <circle cy="-14" r="4.5" fill="#fff" />
            </g>
          </svg>
          <span class="absolute right-4 bottom-4 left-4 flex items-center justify-between rounded-2xl bg-white/95 px-4 py-3 text-sm font-semibold text-ssp-ink">
            <span>Find the showroom</span>
            <span class="text-ssp-red group-hover:underline">Get directions</span>
          </span>
        </a>
      </div>

      <div class="min-w-0 flex-1 rounded-3xl border border-ssp-line bg-white p-6 sm:p-8">
        <div v-if="reference" role="status" class="flex min-h-[420px] flex-col items-center justify-center gap-3.5 text-center">
          <span class="flex size-[72px] items-center justify-center rounded-full bg-[#e7f4ec]">
            <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#12602F" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </span>
          <h2 class="font-display text-3xl font-bold">Message sent</h2>
          <p class="max-w-[420px] leading-relaxed text-ssp-muted">Thank you. Your reference is <strong class="text-ssp-ink">{{ reference }}</strong>. Our team will call you back.</p>
          <button type="button" class="min-h-12 rounded-full border-[1.5px] border-ssp-ink px-5 font-semibold hover:bg-ssp-ink hover:text-white" @click="startAgain">Send another message</button>
        </div>

        <form v-else class="flex flex-col gap-[18px]" novalidate @submit.prevent="submit">
          <h2 class="font-display text-[22px] font-bold">Send us a message</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <label :class="labelClass">
              <span>Name <span aria-hidden="true" class="text-ssp-red">*</span></span>
              <input v-model="form.name" type="text" autocomplete="name" maxlength="150" placeholder="Your full name" required :aria-invalid="!!errors.name" :aria-describedby="errors.name ? 'err-name' : undefined" :class="fieldClass('name')">
              <span v-if="errors.name" id="err-name" class="font-normal text-ssp-red-dark">{{ errors.name }}</span>
            </label>
            <label :class="labelClass">
              <span>Phone <span aria-hidden="true" class="text-ssp-red">*</span></span>
              <input v-model="form.phone" type="tel" autocomplete="tel" maxlength="40" placeholder="07X XXX XXXX" required :aria-invalid="!!errors.phone" :aria-describedby="errors.phone ? 'err-phone' : undefined" :class="fieldClass('phone')">
              <span v-if="errors.phone" id="err-phone" class="font-normal text-ssp-red-dark">{{ errors.phone }}</span>
            </label>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <label :class="labelClass">
              <span>Email <span class="font-normal">(optional)</span></span>
              <input v-model="form.email" type="email" autocomplete="email" maxlength="254" placeholder="you@example.com" :aria-invalid="!!errors.email" :aria-describedby="errors.email ? 'err-email' : undefined" :class="fieldClass('email')">
              <span v-if="errors.email" id="err-email" class="font-normal text-ssp-red-dark">{{ errors.email }}</span>
            </label>
            <label :class="labelClass">
              <span>Vehicle reference <span class="font-normal">(optional)</span></span>
              <input v-model="form.vehicleReference" type="text" maxlength="20" placeholder="e.g. VEH-2026-000101" :aria-invalid="!!errors.vehicleReference" :aria-describedby="errors.vehicleReference ? 'err-vehicle' : undefined" :class="fieldClass('vehicleReference')">
              <span v-if="errors.vehicleReference" id="err-vehicle" class="font-normal text-ssp-red-dark">{{ errors.vehicleReference }}</span>
            </label>
          </div>
          <label :class="labelClass">
            <span>Message <span class="font-normal">(optional)</span></span>
            <textarea v-model="form.message" rows="4" maxlength="500" placeholder="How can we help?" class="rounded-xl border border-[#cfd3d8] px-3.5 py-3 text-base text-ssp-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ssp-red" />
          </label>

          <label class="flex items-start gap-3 text-sm">
            <input v-model="form.consent" type="checkbox" class="mt-0.5 size-[18px] accent-ssp-red" :aria-invalid="!!errors.consent" :aria-describedby="errors.consent ? 'err-consent' : undefined">
            <span>I agree that SSP Motor Trading may use my contact details to respond to this message.
              <span v-if="errors.consent" id="err-consent" class="block text-ssp-red-dark">{{ errors.consent }}</span>
            </span>
          </label>
          <PublicTurnstile v-if="config?.siteKey" :key="verificationAttempt" :site-key="config.siteKey" @token="turnstileToken = $event" />
          <p v-else role="status" class="rounded-xl bg-ssp-paper px-4 py-3 text-sm text-ssp-muted">Online messages are unavailable right now. Please call or message us on WhatsApp instead.</p>
          <p v-if="submitError" role="alert" class="rounded-xl bg-[#fdecee] px-4 py-3 text-sm text-[#7a0d19]">{{ submitError }}</p>
          <div>
            <button type="submit" :disabled="!config?.siteKey || saving" class="flex min-h-[52px] items-center gap-2.5 rounded-full bg-ssp-red px-7 font-semibold text-white hover:bg-ssp-red-dark disabled:opacity-50">
              <SspWheelLoader v-if="saving" size="sm" label="Sending" class="text-white" />
              {{ saving ? 'Sending…' : 'Send message' }}
            </button>
          </div>
        </form>
      </div>
    </section>
  </div>
</template>

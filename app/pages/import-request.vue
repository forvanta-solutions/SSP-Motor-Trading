<script setup lang="ts">
import { publicImportRequestSchema } from '../../shared/validation/public-import-request'
import { customerPhoneSchema } from '../../shared/validation/customer-identity'

definePageMeta({ layout: 'public' })
useSeoMeta({ title: 'Request a quote | SSP Motor Trading', description: 'Tell SSP Motor Trading the vehicle you want. We find it in our stock or import it from Japan.' })

const { data: config } = await useFetch('/api/public/turnstile-config')
const company = useRuntimeConfig().public.company as { phone?: string, whatsapp?: string }
const phoneLink = company.phone ? `tel:${company.phone.replace(/[^\d+]/g, '')}` : ''
const whatsappDigits = (company.whatsapp || '').replace(/\D/g, '')
const whatsappLink = whatsappDigits ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent('Hi SSP, I would like a quote for a vehicle.')}` : ''

const makes = ['Toyota', 'Honda', 'Suzuki', 'Nissan', 'Mitsubishi', 'Mazda', 'Lexus', 'BMW', 'Audi', 'Mercedes-Benz',
  'Land Rover', 'Range Rover', 'Kia', 'Hyundai', 'Porsche', 'Volkswagen', 'Jaguar', 'Jeep', 'Ford', 'BYD', 'Other']
const thisYear = new Date().getFullYear()
const years = Array.from({ length: 25 }, (_, index) => thisYear - index)
const paymentOptions = ['Cash', 'Bank finance or leasing', 'Not sure yet']

const form = reactive({
  name: '', phone: '', email: '',
  make: '', otherMake: '', model: '', grade: '',
  yearFrom: '' as number | '', yearTo: '' as number | '',
  budget: '', payment: '', notes: '', consent: false,
})
const errors = ref<Record<string, string>>({})
const turnstileToken = ref('')
const verificationAttempt = ref(0)
const saving = ref(false)
const submitError = ref('')
const reference = ref('')

// The import request API takes free text, so the structured answers are written out in one clear block for the team.
function requirementsText() {
  const make = form.make === 'Other' ? form.otherMake.trim() : form.make
  const years = form.yearFrom || form.yearTo ? `${form.yearFrom || 'any'} to ${form.yearTo || 'any'}` : ''
  return [
    `Vehicle: ${[make, form.model.trim(), form.grade.trim()].filter(Boolean).join(' ')}`,
    years && `Year: ${years}`,
    form.budget.trim() && `Budget: LKR ${form.budget.trim()}`,
    `Payment: ${form.payment}`,
  ].filter(Boolean).join('\n')
}

function validate() {
  const found: Record<string, string> = {}
  if (!form.name.trim()) found.name = 'Enter your name.'
  const phone = customerPhoneSchema.safeParse(form.phone)
  if (!form.phone.trim()) found.phone = 'Enter a phone number so we can call you.'
  else if (!phone.success) found.phone = phone.error.issues[0]?.message ?? 'Enter a valid phone number.'
  if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) found.email = 'Enter a valid email address, or leave it empty.'
  if (!form.make) found.make = 'Choose a make.'
  else if (form.make === 'Other' && !form.otherMake.trim()) found.make = 'Type the make.'
  if (!form.model.trim()) found.model = 'Enter the model.'
  if (form.yearFrom && form.yearTo && form.yearFrom > form.yearTo) found.year = '"From" must be the same as or before "To".'
  if (!form.payment) found.payment = 'Choose how you plan to pay.'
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
  const input = publicImportRequestSchema.safeParse({
    name: form.name, phone: form.phone, email: form.email,
    vehicleRequirements: requirementsText(),
    message: form.notes.trim() || 'Quote request from the website.',
    consent: form.consent, turnstileToken: turnstileToken.value,
  })
  if (!input.success) {
    submitError.value = turnstileToken.value ? 'Please check your details and try again.' : 'Please complete the security check below.'
    return
  }
  if (saving.value) return
  saving.value = true
  try {
    const result = await $fetch('/api/public/import-requests', { method: 'POST', body: input.data })
    reference.value = result.reference
    if (import.meta.client) window.scrollTo({ top: 0 })
  } catch {
    submitError.value = 'We couldn\'t send your request. Please complete the security check again and retry.'
    turnstileToken.value = ''
    verificationAttempt.value++
  } finally {
    saving.value = false
  }
}

function startAgain() {
  Object.assign(form, { make: '', otherMake: '', model: '', grade: '', yearFrom: '', yearTo: '', budget: '', payment: '', notes: '' })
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
          <NuxtLink to="/" class="hover:text-white">Home</NuxtLink> / Request a quote
        </nav>
        <h1 class="font-display text-[clamp(2.75rem,5.2vw,4.4rem)] leading-[0.95] font-bold tracking-[-0.02em]">Request a quote</h1>
        <p class="max-w-[660px] leading-relaxed text-[#b9bec5]">Tell us what you are looking for. We will find it in our stock or import it, and come back with our best price.</p>
      </section>
    </div>

    <section class="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 pt-6 pb-16 lg:flex-row lg:items-start">
      <div class="min-w-0 flex-1 rounded-3xl border border-ssp-line bg-white p-6 sm:p-8">
        <div v-if="reference" role="status" class="flex min-h-[420px] flex-col items-center justify-center gap-3.5 text-center">
          <span class="flex size-[72px] items-center justify-center rounded-full bg-[#e7f4ec]">
            <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#12602F" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </span>
          <h2 class="font-display text-3xl font-bold">Request sent</h2>
          <p class="max-w-[420px] leading-relaxed text-ssp-muted">Thank you. Your reference is <strong class="text-ssp-ink">{{ reference }}</strong>. Our team will call you with the best options.</p>
          <button type="button" class="min-h-12 rounded-full border-[1.5px] border-ssp-ink px-5 font-semibold hover:bg-ssp-ink hover:text-white" @click="startAgain">Send another request</button>
        </div>

        <form v-else class="flex flex-col gap-[18px]" novalidate @submit.prevent="submit">
          <h2 class="font-display text-[22px] font-bold">Your details</h2>
          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
            <label :class="labelClass">
              <span>Email <span class="font-normal">(optional)</span></span>
              <input v-model="form.email" type="email" autocomplete="email" maxlength="254" placeholder="you@example.com" :aria-invalid="!!errors.email" :aria-describedby="errors.email ? 'err-email' : undefined" :class="fieldClass('email')">
              <span v-if="errors.email" id="err-email" class="font-normal text-ssp-red-dark">{{ errors.email }}</span>
            </label>
          </div>

          <h2 class="mt-2 font-display text-[22px] font-bold">The vehicle you want</h2>
          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label :class="labelClass">
              <span>Make <span aria-hidden="true" class="text-ssp-red">*</span></span>
              <select v-model="form.make" required :aria-invalid="!!errors.make" :aria-describedby="errors.make ? 'err-make' : undefined" :class="fieldClass('make')">
                <option value="" disabled>Choose make</option>
                <option v-for="option in makes" :key="option" :value="option">{{ option }}</option>
              </select>
              <input v-if="form.make === 'Other'" v-model="form.otherMake" type="text" maxlength="60" placeholder="Type the make" aria-label="Other make" :class="fieldClass('make')">
              <span v-if="errors.make" id="err-make" class="font-normal text-ssp-red-dark">{{ errors.make }}</span>
            </label>
            <label :class="labelClass">
              <span>Model <span aria-hidden="true" class="text-ssp-red">*</span></span>
              <input v-model="form.model" type="text" maxlength="80" placeholder="e.g. Aqua, Vezel" required :aria-invalid="!!errors.model" :aria-describedby="errors.model ? 'err-model' : undefined" :class="fieldClass('model')">
              <span v-if="errors.model" id="err-model" class="font-normal text-ssp-red-dark">{{ errors.model }}</span>
            </label>
            <label :class="labelClass">
              <span>Variant or grade <span class="font-normal">(optional)</span></span>
              <input v-model="form.grade" type="text" maxlength="80" placeholder="e.g. Z, G, Hybrid" :class="fieldClass('grade')">
            </label>
          </div>
          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <fieldset class="flex flex-col gap-1.5">
              <legend class="mb-1.5 text-[13px] font-semibold text-ssp-muted">Year <span class="font-normal">(optional)</span></legend>
              <div class="grid grid-cols-2 gap-2">
                <select v-model="form.yearFrom" aria-label="Year from" :aria-invalid="!!errors.year" :class="fieldClass('year')">
                  <option value="">From</option>
                  <option v-for="option in years" :key="option" :value="option">{{ option }}</option>
                </select>
                <select v-model="form.yearTo" aria-label="Year to" :aria-invalid="!!errors.year" :class="fieldClass('year')">
                  <option value="">To</option>
                  <option v-for="option in years" :key="option" :value="option">{{ option }}</option>
                </select>
              </div>
              <span v-if="errors.year" class="text-[13px] text-ssp-red-dark">{{ errors.year }}</span>
            </fieldset>
            <label :class="labelClass">
              <span>Budget (LKR) <span class="font-normal">(optional)</span></span>
              <input v-model="form.budget" type="text" inputmode="numeric" maxlength="20" placeholder="e.g. 12,000,000" :class="fieldClass('budget')">
            </label>
            <label :class="labelClass">
              <span>How will you pay? <span aria-hidden="true" class="text-ssp-red">*</span></span>
              <select v-model="form.payment" required :aria-invalid="!!errors.payment" :aria-describedby="errors.payment ? 'err-payment' : undefined" :class="fieldClass('payment')">
                <option value="" disabled>Choose one</option>
                <option v-for="option in paymentOptions" :key="option" :value="option">{{ option }}</option>
              </select>
              <span v-if="errors.payment" id="err-payment" class="font-normal text-ssp-red-dark">{{ errors.payment }}</span>
            </label>
          </div>
          <label :class="labelClass">
            <span>Anything else <span class="font-normal">(optional)</span></span>
            <textarea v-model="form.notes" rows="3" maxlength="500" placeholder="Colour, mileage, features you need" class="rounded-xl border border-[#cfd3d8] px-3.5 py-3 text-base text-ssp-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ssp-red" />
          </label>

          <label class="flex items-start gap-3 text-sm">
            <input v-model="form.consent" type="checkbox" class="mt-0.5 size-[18px] accent-ssp-red" :aria-invalid="!!errors.consent" :aria-describedby="errors.consent ? 'err-consent' : undefined">
            <span>I agree that SSP Motor Trading may use my contact details to respond to this request.
              <span v-if="errors.consent" id="err-consent" class="block text-ssp-red-dark">{{ errors.consent }}</span>
            </span>
          </label>
          <PublicTurnstile v-if="config?.siteKey" :key="verificationAttempt" :site-key="config.siteKey" @token="turnstileToken = $event" />
          <p v-else role="status" class="rounded-xl bg-ssp-paper px-4 py-3 text-sm text-ssp-muted">Online requests are unavailable right now. Please call or message us instead.</p>
          <p v-if="submitError" role="alert" class="rounded-xl bg-[#fdecee] px-4 py-3 text-sm text-[#7a0d19]">{{ submitError }}</p>
          <div class="flex flex-wrap items-center gap-3">
            <button type="submit" :disabled="!config?.siteKey || saving" class="flex min-h-[52px] items-center gap-2.5 rounded-full bg-ssp-red px-7 font-semibold text-white hover:bg-ssp-red-dark disabled:opacity-50">
              <SspWheelLoader v-if="saving" size="sm" label="Sending" class="text-white" />
              {{ saving ? 'Sending…' : 'Send my request' }}
            </button>
          </div>
        </form>
      </div>

      <aside class="flex flex-col gap-4 lg:w-[360px] lg:shrink-0">
        <div class="flex flex-col gap-3.5 rounded-3xl bg-ssp-ink p-7 text-white">
          <h2 class="font-display text-[22px] font-bold">How it works</h2>
          <ol class="flex list-decimal flex-col gap-2.5 pl-5 leading-normal text-[#c3c7cc]">
            <li>Tell us the car and your budget.</li>
            <li>We send you a quote for stock or an import from Japan.</li>
            <li>Once you confirm, you get a reference to track the vehicle.</li>
          </ol>
        </div>
        <div v-if="phoneLink || whatsappLink" class="flex flex-col gap-2.5 rounded-3xl border border-ssp-line bg-white p-6">
          <strong>Prefer to talk?</strong>
          <a v-if="phoneLink" :href="phoneLink" class="font-semibold underline underline-offset-4">{{ company.phone }}</a>
          <a v-if="whatsappLink" :href="whatsappLink" target="_blank" rel="noopener" class="font-semibold underline underline-offset-4">Message us on WhatsApp</a>
        </div>
      </aside>
    </section>
  </div>
</template>

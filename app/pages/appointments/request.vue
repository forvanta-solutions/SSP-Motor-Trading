<script setup lang="ts">
import { publicAppointmentSchema } from '../../../shared/validation/public-appointment'
import { customerPhoneSchema } from '../../../shared/validation/customer-identity'
import { formatLkrForDisplay } from '../../../shared/money/lkr'
import type { listPublicCatalogue } from '../../../server/services/public/catalogue-list'

type CataloguePage = Awaited<ReturnType<typeof listPublicCatalogue>>

definePageMeta({ layout: 'public' })
useSeoMeta({ title: 'Book a visit or test drive | SSP Motor Trading', description: 'Book a showroom visit or a test drive at SSP Motor Trading.' })

const route = useRoute()
const queryVehicle = typeof route.query.vehicle === 'string' && /^VEH-\d{4}-\d{6}$/.test(route.query.vehicle) ? route.query.vehicle : ''
const { data: config } = await useFetch('/api/public/turnstile-config')
const { data: stock } = useLazyFetch<CataloguePage>('/api/public/vehicles', { query: { page: 1 }, server: false })
const company = useRuntimeConfig().public.company as { phone?: string, address?: string, hours?: string }
const phoneLink = company.phone ? `tel:${company.phone.replace(/[^\d+]/g, '')}` : ''

const purposes = [
  { id: 'view', label: 'View a vehicle' },
  { id: 'test', label: 'Test drive' },
  { id: 'finance', label: 'Talk about finance' },
] as const
type Purpose = typeof purposes[number]['id']

// Showroom hours are 8 AM to 10 PM; the last slot leaves time for a proper look.
const timeSlots = Array.from({ length: 27 }, (_, index) => {
  const minutes = 8 * 60 + index * 30
  const hours = Math.floor(minutes / 60)
  const value = `${String(hours).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
  const label = `${((hours + 11) % 12) + 1}:${String(minutes % 60).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`
  return { value, label }
})
// Today's date in Sri Lanka, so the date picker never offers a day that has already passed there.
const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10)

const form = reactive({
  purpose: (queryVehicle ? 'test' : 'view') as Purpose,
  name: '', phone: '', email: '', date: '', time: '', vehicle: queryVehicle, notes: '', consent: false,
})
const errors = ref<Record<string, string>>({})
const turnstileToken = ref('')
const verificationAttempt = ref(0)
const saving = ref(false)
const submitError = ref('')
const reference = ref('')

const vehicleOptions = computed(() => stock.value?.vehicles.filter(item => item.availability === 'available' || item.availability === 'coming_soon') ?? [])
const { data: chosen } = useLazyFetch<{ reference: string, title: string, manufactureYear: number | null, fuelType: string | null, mileageKm: number | null, priceMinor: number, photoIds: string[] }>(
  () => `/api/public/vehicles/${form.vehicle}`,
  { server: false, immediate: Boolean(form.vehicle), watch: [() => form.vehicle] },
)
const chosenVehicle = computed(() => (form.vehicle && chosen.value?.reference === form.vehicle ? chosen.value : null))

function validate() {
  const found: Record<string, string> = {}
  if (!form.name.trim()) found.name = 'Enter your name.'
  const phone = customerPhoneSchema.safeParse(form.phone)
  if (!form.phone.trim()) found.phone = 'Enter a phone number so we can confirm your visit.'
  else if (!phone.success) found.phone = phone.error.issues[0]?.message ?? 'Enter a valid phone number.'
  if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) found.email = 'Enter a valid email address, or leave it empty.'
  if (!form.date) found.date = 'Choose a date.'
  if (!form.time) found.time = 'Choose a time.'
  if (form.date && form.time && Date.parse(`${form.date}T${form.time}:00+05:30`) <= Date.now()) found.time = 'Choose a time later than now.'
  if (form.purpose === 'test' && !form.vehicle) found.vehicle = 'Choose the vehicle you want to test drive.'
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
  const purposeNote = form.purpose === 'finance' ? 'Wants to talk about finance.' : ''
  const input = publicAppointmentSchema.safeParse({
    kind: form.purpose === 'test' ? 'test_drive' : 'showroom',
    name: form.name, phone: form.phone, email: form.email,
    preferredAt: new Date(`${form.date}T${form.time}:00+05:30`).toISOString(),
    vehicleReference: form.vehicle || undefined,
    notes: [purposeNote, form.notes.trim()].filter(Boolean).join(' ').slice(0, 500),
    consent: form.consent, turnstileToken: turnstileToken.value,
  })
  if (!input.success) {
    submitError.value = turnstileToken.value ? 'Please check your details and try again.' : 'Please complete the security check below.'
    return
  }
  if (saving.value) return
  saving.value = true
  try {
    const result = await $fetch('/api/public/appointments', { method: 'POST', body: input.data })
    reference.value = result.reference
    if (import.meta.client) window.scrollTo({ top: 0 })
  } catch {
    submitError.value = 'We couldn\'t book your visit. Please complete the security check again and retry.'
    turnstileToken.value = ''
    verificationAttempt.value++
  } finally {
    saving.value = false
  }
}

function clearForm() {
  Object.assign(form, { purpose: 'view', name: '', phone: '', email: '', date: '', time: '', vehicle: '', notes: '', consent: false })
  errors.value = {}
  submitError.value = ''
}

const slotLabel = computed(() => timeSlots.find(slot => slot.value === form.time)?.label ?? '')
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
          <NuxtLink to="/" class="hover:text-white">Home</NuxtLink> / Book a visit
        </nav>
        <h1 class="font-display text-[clamp(2.75rem,5.2vw,4.4rem)] leading-[0.95] font-bold tracking-[-0.02em]">Book a visit or test drive</h1>
        <p class="max-w-[660px] leading-relaxed text-[#b9bec5]">Choose a time and we will have the vehicle ready for you.</p>
      </section>
    </div>

    <section class="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 pt-6 pb-16 lg:flex-row lg:items-start">
      <div class="min-w-0 flex-1 rounded-3xl border border-ssp-line bg-white p-6 sm:p-8">
        <div v-if="reference" role="status" class="flex min-h-[420px] flex-col items-center justify-center gap-3.5 text-center">
          <span class="flex size-[72px] items-center justify-center rounded-full bg-[#e7f4ec]">
            <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#12602F" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </span>
          <h2 class="font-display text-3xl font-bold">Request received</h2>
          <p class="max-w-[440px] leading-relaxed text-ssp-muted">
            Thank you. Your reference is <strong class="text-ssp-ink">{{ reference }}</strong>.
            We'll call you to confirm {{ form.date }} at {{ slotLabel }}.
          </p>
          <NuxtLink to="/vehicles" class="flex min-h-12 items-center rounded-full border-[1.5px] border-ssp-ink px-5 font-semibold hover:bg-ssp-ink hover:text-white">Browse more vehicles</NuxtLink>
        </div>

        <form v-else class="flex flex-col gap-[18px]" novalidate @submit.prevent="submit" @reset.prevent="clearForm">
          <fieldset>
            <legend class="mb-2.5 text-[13px] font-semibold text-ssp-muted">What would you like to do?</legend>
            <div class="flex flex-wrap gap-2.5">
              <label
                v-for="purpose in purposes"
                :key="purpose.id"
                class="flex min-h-12 cursor-pointer items-center rounded-full border-[1.5px] border-ssp-ink px-5 font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ssp-red"
                :class="form.purpose === purpose.id ? 'bg-ssp-ink text-white' : 'bg-white hover:bg-ssp-paper'">
                <input v-model="form.purpose" type="radio" name="purpose" :value="purpose.id" class="sr-only">
                {{ purpose.label }}
              </label>
            </div>
          </fieldset>

          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label :class="labelClass">
              <span>Name <span aria-hidden="true" class="text-ssp-red">*</span></span>
              <input v-model="form.name" type="text" autocomplete="name" maxlength="150" placeholder="Your full name" :aria-invalid="!!errors.name" :aria-describedby="errors.name ? 'err-name' : undefined" :class="fieldClass('name')">
              <span v-if="errors.name" id="err-name" class="font-normal text-ssp-red-dark">{{ errors.name }}</span>
            </label>
            <label :class="labelClass">
              <span>Phone <span aria-hidden="true" class="text-ssp-red">*</span></span>
              <input v-model="form.phone" type="tel" autocomplete="tel" maxlength="40" placeholder="07X XXX XXXX" :aria-invalid="!!errors.phone" :aria-describedby="errors.phone ? 'err-phone' : undefined" :class="fieldClass('phone')">
              <span v-if="errors.phone" id="err-phone" class="font-normal text-ssp-red-dark">{{ errors.phone }}</span>
            </label>
            <label :class="labelClass">
              <span>Email <span class="font-normal">(optional)</span></span>
              <input v-model="form.email" type="email" autocomplete="email" maxlength="254" placeholder="you@example.com" :aria-invalid="!!errors.email" :aria-describedby="errors.email ? 'err-email' : undefined" :class="fieldClass('email')">
              <span v-if="errors.email" id="err-email" class="font-normal text-ssp-red-dark">{{ errors.email }}</span>
            </label>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <label :class="labelClass">
              <span>Preferred date <span aria-hidden="true" class="text-ssp-red">*</span></span>
              <input v-model="form.date" type="date" :min="today" :aria-invalid="!!errors.date" :aria-describedby="errors.date ? 'err-date' : undefined" :class="fieldClass('date')">
              <span v-if="errors.date" id="err-date" class="font-normal text-ssp-red-dark">{{ errors.date }}</span>
            </label>
            <label :class="labelClass">
              <span>Preferred time <span aria-hidden="true" class="text-ssp-red">*</span></span>
              <select v-model="form.time" :aria-invalid="!!errors.time" :aria-describedby="errors.time ? 'err-time' : undefined" :class="fieldClass('time')">
                <option value="" disabled>Choose a time</option>
                <option v-for="slot in timeSlots" :key="slot.value" :value="slot.value">{{ slot.label }}</option>
              </select>
              <span v-if="errors.time" id="err-time" class="font-normal text-ssp-red-dark">{{ errors.time }}</span>
            </label>
          </div>

          <label :class="labelClass">
            <span>Vehicle <span v-if="form.purpose === 'test'" aria-hidden="true" class="text-ssp-red">*</span><span v-else class="font-normal">(optional)</span></span>
            <select v-model="form.vehicle" :aria-invalid="!!errors.vehicle" :aria-describedby="errors.vehicle ? 'err-vehicle' : undefined" :class="fieldClass('vehicle')">
              <option value="">{{ form.purpose === 'test' ? 'Choose a vehicle' : 'No particular vehicle' }}</option>
              <option v-if="form.vehicle && !vehicleOptions.some(item => item.reference === form.vehicle)" :value="form.vehicle">{{ chosenVehicle?.title ?? form.vehicle }}</option>
              <option v-for="item in vehicleOptions" :key="item.reference" :value="item.reference">
                {{ item.title }}{{ item.manufactureYear ? ` · ${item.manufactureYear}` : '' }}
              </option>
            </select>
            <span v-if="errors.vehicle" id="err-vehicle" class="font-normal text-ssp-red-dark">{{ errors.vehicle }}</span>
          </label>
          <label :class="labelClass">
            <span>Notes <span class="font-normal">(optional)</span></span>
            <textarea v-model="form.notes" rows="3" maxlength="450" placeholder="e.g. I would like to discuss finance too" class="rounded-xl border border-[#cfd3d8] px-3.5 py-3 text-base text-ssp-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ssp-red" />
          </label>

          <label class="flex items-start gap-3 text-sm">
            <input v-model="form.consent" type="checkbox" class="mt-0.5 size-[18px] accent-ssp-red" :aria-invalid="!!errors.consent" :aria-describedby="errors.consent ? 'err-consent' : undefined">
            <span>I agree that SSP Motor Trading may use my contact details to arrange this visit.
              <span v-if="errors.consent" id="err-consent" class="block text-ssp-red-dark">{{ errors.consent }}</span>
            </span>
          </label>
          <PublicTurnstile v-if="config?.siteKey" :key="verificationAttempt" :site-key="config.siteKey" @token="turnstileToken = $event" />
          <p v-else role="status" class="rounded-xl bg-ssp-paper px-4 py-3 text-sm text-ssp-muted">Online booking is unavailable right now. Please call us to arrange your visit.</p>
          <p v-if="submitError" role="alert" class="rounded-xl bg-[#fdecee] px-4 py-3 text-sm text-[#7a0d19]">{{ submitError }}</p>
          <div class="flex flex-wrap gap-3">
            <button type="submit" :disabled="!config?.siteKey || saving" class="flex min-h-[52px] items-center gap-2.5 rounded-full bg-ssp-red px-7 font-semibold text-white hover:bg-ssp-red-dark disabled:opacity-50">
              <SspWheelLoader v-if="saving" size="sm" label="Booking" />
              {{ saving ? 'Booking…' : 'Book my visit' }}
            </button>
            <button type="reset" class="min-h-[52px] rounded-full border-[1.5px] border-[#cfd3d8] bg-white px-6 font-semibold hover:border-ssp-ink">Clear</button>
          </div>
        </form>
      </div>

      <aside class="flex flex-col gap-4 lg:w-[360px] lg:shrink-0">
        <NuxtLink v-if="chosenVehicle" :to="`/vehicles/${chosenVehicle.reference}`" class="flex items-center gap-4 rounded-3xl border border-ssp-line bg-white p-5 hover:border-[#cfd3d8]">
          <div class="aspect-[4/3] w-[120px] shrink-0 overflow-hidden rounded-xl bg-[#eceef1]">
            <img v-if="chosenVehicle.photoIds[0]" :src="`/api/public/vehicles/${chosenVehicle.reference}/photos/${chosenVehicle.photoIds[0]}?variant=thumbnail`" alt="" class="size-full object-cover">
          </div>
          <div class="flex min-w-0 flex-col gap-1">
            <strong>{{ chosenVehicle.title }}</strong>
            <span class="text-sm text-ssp-muted">{{ [chosenVehicle.manufactureYear, chosenVehicle.fuelType, chosenVehicle.mileageKm != null ? `${chosenVehicle.mileageKm.toLocaleString('en-LK')} km` : null].filter(Boolean).join(' · ') }}</span>
            <span class="font-bold text-ssp-red-dark">LKR {{ formatLkrForDisplay(chosenVehicle.priceMinor) }}</span>
          </div>
        </NuxtLink>
        <div class="flex flex-col gap-2.5 rounded-3xl bg-ssp-ink p-7 text-white">
          <h2 class="font-display text-[22px] font-bold">Showroom</h2>
          <span v-if="company.address" class="text-[#c3c7cc]">{{ company.address }}</span>
          <span v-if="company.hours" class="text-[#c3c7cc]">{{ company.hours }}</span>
          <a v-if="phoneLink" :href="phoneLink" class="font-semibold underline underline-offset-4">{{ company.phone }}</a>
        </div>
      </aside>
    </section>
  </div>
</template>

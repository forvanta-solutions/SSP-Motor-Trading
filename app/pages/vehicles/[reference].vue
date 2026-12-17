<script setup lang="ts">
import { formatLkrForDisplay, formatLkrMinorUnits } from '../../../shared/money/lkr'
import { defaultFinanceTerms, estimateMonthlyPayment } from '../../../shared/finance/estimate'
import type { FinanceTerm } from '../../../shared/finance/estimate'
import type { readPublicVehicle } from '../../../server/services/public/catalogue-detail'
import type { listPublicCatalogue } from '../../../server/services/public/catalogue-list'

type PublicVehicle = NonNullable<Awaited<ReturnType<typeof readPublicVehicle>>>
type CataloguePage = Awaited<ReturnType<typeof listPublicCatalogue>>

definePageMeta({ layout: 'public' })
const route = useRoute()
const reference = String(route.params.reference)
const { data: vehicle, status, error, refresh } = await useFetch<PublicVehicle>(`/api/public/vehicles/${reference}`)
if (error.value?.statusCode === 404) throw createError({ statusCode: 404, statusMessage: 'Vehicle not found' })
useSeoMeta({
  title: () => vehicle.value ? `${vehicle.value.title} | SSP Motor Trading` : 'Vehicle | SSP Motor Trading',
  description: () => vehicle.value?.description || 'View an SSP Motor Trading vehicle.',
})

const config = useRuntimeConfig()
const company = config.public.company as { phone?: string, whatsapp?: string, address?: string, hours?: string }
const terms = (config.public.financeTerms as FinanceTerm[] | undefined)?.length ? config.public.financeTerms as FinanceTerm[] : defaultFinanceTerms

const availability = {
  available: { label: 'In showroom', tone: 'bg-[#e7f4ec] text-[#12602f]' },
  coming_soon: { label: 'Arriving soon', tone: 'bg-[#fff4dc] text-[#7a4b00]' },
  reserved: { label: 'Reserved', tone: 'bg-[#eef0f3] text-[#3d434a]' },
  unavailable: { label: 'Unavailable', tone: 'bg-[#eef0f3] text-[#3d434a]' },
  sold: { label: 'Sold', tone: 'bg-[#fdecee] text-[#7a0d19]' },
} as const

// Photo gallery: one large photo with thumbnails underneath.
const activePhoto = ref(0)
const photoIds = computed(() => vehicle.value?.photoIds ?? [])
function photoUrl(id: string, variant: 'image' | 'thumbnail' = 'image') {
  return `/api/public/vehicles/${reference}/photos/${id}?variant=${variant}`
}
function stepPhoto(step: number) {
  const count = photoIds.value.length
  if (count) activePhoto.value = (activePhoto.value + step + count) % count
}

// A simple monthly estimate with no down payment on the five-year term (or the first term available).
const estimate = computed(() => {
  if (!vehicle.value) return null
  const term = terms.find(item => item.months === 60) ?? terms.find(item => item.months) ?? null
  if (!term) return null
  const result = estimateMonthlyPayment(formatLkrMinorUnits(vehicle.value.priceMinor), '', term.monthlyPer100k)
  return result.ok ? { term, monthlyMinor: result.monthlyMinor } : null
})

const whatsappLink = computed(() => {
  const digits = (company.whatsapp || '').replace(/\D/g, '')
  if (!digits || !vehicle.value) return ''
  const text = `Hi SSP, I'm interested in the ${vehicle.value.title} (${vehicle.value.reference}).`
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
})
const phoneLink = computed(() => (company.phone ? `tel:${company.phone.replace(/[^\d+]/g, '')}` : ''))
const directionsLink = computed(() => (company.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`SSP Motor Trading, ${company.address}`)}` : ''))

const specs = computed(() => {
  const item = vehicle.value
  if (!item) return []
  const list: Array<[string, string | number | null]> = [
    ['Make', item.make], ['Model', item.model], ['Grade', item.grade],
    ['Year of manufacture', item.manufactureYear], ['Body type', item.bodyType], ['Category', item.category],
    ['Fuel', item.fuelType], ['Transmission', item.transmission],
    ['Mileage', item.mileageKm === null ? null : `${item.mileageKm.toLocaleString('en-LK')} km`],
    ['Colour', item.exteriorColor], ['Seats', item.seatCount],
  ]
  return list.filter((entry): entry is [string, string | number] => entry[1] !== null && entry[1] !== '')
})
const summary = computed(() => [vehicle.value?.manufactureYear, vehicle.value?.fuelType, vehicle.value?.transmission,
  vehicle.value?.mileageKm != null ? `${vehicle.value.mileageKm.toLocaleString('en-LK')} km` : null].filter(Boolean).join(' · '))

// Similar vehicles: same make first, loaded after the page so they never hold it up.
const { data: similarPage } = useLazyFetch<CataloguePage>('/api/public/vehicles', {
  query: computed(() => ({ page: 1, make: vehicle.value?.make ?? '' })),
  server: false,
})
const similar = computed(() => (similarPage.value?.vehicles ?? []).filter(item => item.reference !== reference).slice(0, 4))
</script>

<template>
  <div class="bg-ssp-paper">
    <nav aria-label="Breadcrumb" class="mx-auto max-w-[1200px] px-6 pt-6 text-sm text-ssp-muted">
      <NuxtLink to="/" class="hover:text-ssp-red">Home</NuxtLink> /
      <NuxtLink to="/vehicles" class="hover:text-ssp-red">Vehicles</NuxtLink>
      <template v-if="vehicle"> / <span class="text-ssp-ink">{{ vehicle.title }}</span></template>
    </nav>

    <div v-if="status === 'pending'" class="mx-auto max-w-[1200px] px-6 py-24">
      <SspWheelLoader label="Loading vehicle…" />
    </div>

    <div v-else-if="status === 'error' || !vehicle" class="mx-auto max-w-[1200px] px-6 py-10">
      <div role="alert" class="flex flex-col items-start gap-2 rounded-2xl bg-[#fdecee] p-5 text-sm text-[#7a0d19]">
        <strong>We couldn't load this vehicle.</strong>
        <span>Check your connection and try again.</span>
        <div class="mt-1 flex gap-3">
          <button type="button" class="min-h-10 rounded-full border-[1.5px] border-[#7a0d19] px-4 font-semibold" @click="refresh()">Try again</button>
          <NuxtLink to="/vehicles" class="flex min-h-10 items-center px-2 font-semibold underline">All vehicles</NuxtLink>
        </div>
      </div>
    </div>

    <template v-else>
      <section class="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 pt-5 pb-10 lg:flex-row lg:items-start">
        <div class="flex min-w-0 flex-1 flex-col gap-3">
          <div class="relative aspect-[16/10] overflow-hidden rounded-[18px] bg-[#eceef1]">
            <img v-if="photoIds.length" :key="photoIds[activePhoto]" :src="photoUrl(photoIds[activePhoto]!)" :alt="`${vehicle.title}, photo ${activePhoto + 1} of ${photoIds.length}`" class="size-full object-cover">
            <span v-else class="flex size-full items-center justify-center text-ssp-muted">Photos coming soon</span>
            <template v-if="photoIds.length > 1">
              <button type="button" aria-label="Previous photo" class="absolute top-1/2 left-3 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow" @click="stepPhoto(-1)">
                <svg aria-hidden="true" viewBox="0 0 24 24" class="size-[18px]" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 6l-6 6 6 6" /></svg>
              </button>
              <button type="button" aria-label="Next photo" class="absolute top-1/2 right-3 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow" @click="stepPhoto(1)">
                <svg aria-hidden="true" viewBox="0 0 24 24" class="size-[18px]" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6l6 6-6 6" /></svg>
              </button>
              <span class="absolute right-3 bottom-3 rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold text-white">{{ activePhoto + 1 }} / {{ photoIds.length }}</span>
            </template>
          </div>
          <div v-if="photoIds.length > 1" class="grid grid-cols-5 gap-2.5">
            <button
              v-for="(id, index) in photoIds"
              :key="id"
              type="button"
              :aria-label="`Show photo ${index + 1}`"
              :aria-current="index === activePhoto ? 'true' : undefined"
              class="aspect-[4/3] overflow-hidden rounded-[10px] border bg-[#eceef1]"
              :class="index === activePhoto ? 'border-2 border-ssp-ink' : 'border-ssp-line opacity-80 hover:opacity-100'"
              @click="activePhoto = index">
              <img :src="photoUrl(id, 'thumbnail')" alt="" loading="lazy" class="size-full object-cover">
            </button>
          </div>
        </div>

        <aside class="flex flex-col gap-4 rounded-[18px] border border-ssp-line bg-white p-7 lg:sticky lg:top-28 lg:w-[380px] lg:shrink-0">
          <span class="self-start rounded-full px-3 py-1 text-[13px] font-semibold" :class="availability[vehicle.availability].tone">
            {{ availability[vehicle.availability].label }} · Ref {{ vehicle.reference }}
          </span>
          <h1 class="font-display text-[34px] leading-[1.1] font-bold tracking-tight">{{ vehicle.title }}</h1>
          <p v-if="summary" class="text-ssp-muted">{{ summary }}</p>
          <div>
            <p class="font-display text-4xl font-bold">LKR {{ formatLkrForDisplay(vehicle.priceMinor) }}</p>
            <p v-if="vehicle.negotiable" class="mt-1 text-sm text-ssp-muted">Price negotiable</p>
          </div>
          <div v-if="estimate" class="flex flex-col gap-1 rounded-xl bg-ssp-paper px-4 py-3.5">
            <span class="text-sm text-ssp-muted">Estimated monthly payment</span>
            <strong class="text-xl">LKR {{ formatLkrForDisplay(estimate.monthlyMinor) }} a month</strong>
            <span class="text-[13px] text-ssp-muted">
              No down payment, {{ estimate.term.label }}.
              <NuxtLink :to="{ path: '/finance', query: { price: formatLkrMinorUnits(vehicle.priceMinor) } }" class="font-semibold text-ssp-ink underline underline-offset-2">Change the numbers</NuxtLink>
            </span>
          </div>
          <a v-if="whatsappLink" :href="whatsappLink" target="_blank" rel="noopener" class="flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-ssp-red font-semibold text-white hover:bg-ssp-red-dark">
            Ask about this car on WhatsApp
          </a>
          <NuxtLink v-else :to="`/enquire?vehicle=${vehicle.reference}`" class="flex min-h-[50px] items-center justify-center rounded-full bg-ssp-red font-semibold text-white hover:bg-ssp-red-dark">
            Ask about this car
          </NuxtLink>
          <NuxtLink :to="`/appointments/request?vehicle=${vehicle.reference}`" class="flex min-h-[50px] items-center justify-center rounded-full border-[1.5px] border-ssp-ink font-semibold hover:bg-ssp-ink hover:text-white">
            Book a visit or test drive
          </NuxtLink>
          <a v-if="phoneLink" :href="phoneLink" class="text-center font-semibold">Or call {{ company.phone }}</a>
        </aside>
      </section>

      <section class="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 pb-10 lg:flex-row lg:items-start">
        <div class="flex min-w-0 flex-1 flex-col gap-8">
          <div class="rounded-[18px] border border-ssp-line bg-white p-7">
            <h2 class="mb-5 font-display text-2xl font-bold">Specifications</h2>
            <dl class="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-x-6 gap-y-4">
              <div v-for="[label, value] in specs" :key="label" class="flex flex-col gap-1 border-b border-[#efede8] pb-3">
                <dt class="text-[13px] text-ssp-muted">{{ label }}</dt>
                <dd class="font-semibold">{{ value }}</dd>
              </div>
            </dl>
          </div>
          <div v-if="vehicle.description || vehicle.features.length" class="flex flex-col gap-3 rounded-[18px] border border-ssp-line bg-white p-7">
            <h2 class="font-display text-2xl font-bold">About this vehicle</h2>
            <p v-if="vehicle.description" class="leading-relaxed whitespace-pre-wrap text-[#2e3338]">{{ vehicle.description }}</p>
            <ul v-if="vehicle.features.length" class="mt-2 grid gap-2 sm:grid-cols-2">
              <li v-for="feature in vehicle.features" :key="feature" class="flex items-start gap-2">
                <svg aria-hidden="true" viewBox="0 0 24 24" class="mt-0.5 size-[18px] shrink-0 text-ssp-red" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12l5 5 9-10" /></svg>
                {{ feature }}
              </li>
            </ul>
          </div>
        </div>
        <div v-if="company.address || company.hours" class="flex flex-col gap-3 rounded-[18px] bg-ssp-ink p-7 text-white lg:w-[380px] lg:shrink-0">
          <h2 class="font-display text-[22px] font-bold">Visit to see it</h2>
          <p class="leading-normal text-[#c9ccd0]">
            <template v-if="company.address">{{ company.address }}<br></template>
            <template v-if="company.hours">{{ company.hours }}</template>
          </p>
          <a v-if="directionsLink" :href="directionsLink" target="_blank" rel="noopener" class="font-semibold underline underline-offset-4">Get directions</a>
        </div>
      </section>

      <section v-if="similar.length" aria-labelledby="similar-title" class="mx-auto max-w-[1200px] px-6 pt-4 pb-16">
        <h2 id="similar-title" class="mb-5 font-display text-[28px] font-bold">Similar vehicles</h2>
        <div class="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-5">
          <NuxtLink v-for="item in similar" :key="item.reference" :to="`/vehicles/${item.reference}`" class="group flex flex-col overflow-hidden rounded-2xl border border-ssp-line bg-white hover:shadow-[0_8px_24px_rgb(17_19_21/8%)]">
            <div class="aspect-[4/3] overflow-hidden bg-[#eceef1]">
              <img v-if="item.thumbnailId" :src="`/api/public/vehicles/${item.reference}/photos/${item.thumbnailId}?variant=thumbnail`" :alt="item.title" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none">
            </div>
            <div class="flex flex-col gap-1.5 p-4">
              <h3 class="font-display text-[17px] font-bold">{{ item.title }}</h3>
              <p class="text-sm text-ssp-muted">{{ [item.manufactureYear, item.fuelType, item.transmission].filter(Boolean).join(' · ') }}</p>
              <p class="mt-1 text-lg font-bold">LKR {{ formatLkrForDisplay(item.priceMinor) }}</p>
            </div>
          </NuxtLink>
        </div>
      </section>
    </template>
  </div>
</template>

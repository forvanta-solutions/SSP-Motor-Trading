<script setup lang="ts">
import { formatLkrMinorUnits } from '../../shared/money/lkr'
import type { listPublicCatalogue } from '../../server/services/public/catalogue-list'

type CataloguePage = Awaited<ReturnType<typeof listPublicCatalogue>>
type CatalogueVehicle = CataloguePage['vehicles'][number]

definePageMeta({ layout: 'public' })
useSeoMeta({
  title: 'SSP Motor Trading | Vehicles and imports in Sri Lanka',
  description: 'Browse vehicles, import a car from Japan and estimate finance with SSP Motor Trading (Pvt) Ltd in Sri Lanka.',
})

const company = useRuntimeConfig().public.company as { hours?: string }
const { data, status, refresh } = await useFetch<CataloguePage>('/api/public/vehicles', { query: { page: 1 } })

const withPhotos = computed(() => (data.value?.vehicles ?? []).filter(vehicle => vehicle.thumbnailId))
const heroVehicles = computed(() => withPhotos.value.slice(0, 3))
const featured = computed(() => (data.value?.vehicles ?? []).slice(0, 4))

const slide = ref(0)
const current = computed<CatalogueVehicle | undefined>(() => heroVehicles.value[slide.value])
function go(step: number) {
  const count = heroVehicles.value.length
  if (count) slide.value = (slide.value + step + count) % count
}

// Rotate the hero every 6 seconds unless the visitor paused it or prefers reduced motion.
const paused = ref(false)
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) paused.value = true
  timer = setInterval(() => { if (!paused.value) go(1) }, 6000)
})
onBeforeUnmount(() => clearInterval(timer))

const searchText = ref('')
const fuelType = ref('')
const transmission = ref('')
const fuelOptions = ['Petrol', 'Diesel', 'Hybrid', 'Electric']
const transmissionOptions = ['Automatic', 'Manual']
function submitSearch() {
  const query: Record<string, string> = {}
  if (searchText.value.trim()) query.search = searchText.value.trim()
  if (fuelType.value) query.fuelType = fuelType.value
  if (transmission.value) query.transmission = transmission.value
  return navigateTo({ path: '/vehicles', query })
}

const popular = [
  { label: 'Hybrid', query: { fuelType: 'Hybrid' } },
  { label: 'Petrol', query: { fuelType: 'Petrol' } },
  { label: 'Automatic', query: { transmission: 'Automatic' } },
]
const makes = ['Toyota', 'Honda', 'Suzuki', 'Nissan', 'Mitsubishi', 'Mazda', 'Land Rover', 'Mercedes-Benz']

const why = computed(() => [
  { title: 'Rated 5.0 on Google', text: 'What our customers say about buying with us.' },
  { title: 'Imports you can track', text: 'Seven clear steps from Japan to our branch.' },
  { title: 'Finance made simple', text: 'Estimate your monthly payment before you visit.' },
  { title: company.hours ? 'Open every day' : 'Visit our showroom', text: company.hours || 'See a vehicle in person or book a test drive.' },
])

function photoUrl(vehicle: CatalogueVehicle, variant: 'image' | 'thumbnail') {
  return `/api/public/vehicles/${vehicle.reference}/photos/${vehicle.thumbnailId}?variant=${variant}`
}
function meta(vehicle: CatalogueVehicle) {
  return [vehicle.manufactureYear, vehicle.make, vehicle.model].filter(Boolean).join(' · ')
}
</script>

<template>
  <div>
    <section aria-labelledby="home-title" class="relative overflow-hidden bg-gradient-to-b from-white to-ssp-paper">
      <div aria-hidden="true" class="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2 font-display text-[clamp(180px,34vw,440px)] leading-[0.8] font-black tracking-[-0.06em] whitespace-nowrap text-[#efedea] italic select-none">
        SSP
      </div>

      <div class="relative mx-auto max-w-[1240px] px-6 pt-10">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="flex max-w-md flex-col gap-2">
            <h1 id="home-title" class="text-[13px] font-semibold tracking-[0.14em] text-ssp-red uppercase">SSP Motor Trading</h1>
            <p class="text-[13px] font-semibold tracking-[0.14em] text-ssp-muted uppercase">Import · Sales · Finance · After sales</p>
            <template v-if="current">
              <p class="mt-1 font-display text-4xl leading-[1.05] font-bold tracking-tight sm:text-[42px]">{{ current.title }}</p>
              <p class="text-[15px] text-ssp-muted">{{ meta(current) }}</p>
              <p class="mt-1 font-display text-2xl font-bold">LKR {{ formatLkrMinorUnits(current.priceMinor) }}</p>
            </template>
            <template v-else>
              <p class="mt-1 font-display text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl">Quality vehicles with trusted service.</p>
              <p class="text-[15px] text-ssp-muted">Browse our stock, or tell us the car you want and we import it from Japan.</p>
              <div v-if="status !== 'pending'" class="mt-4 flex flex-wrap gap-3">
                <NuxtLink to="/vehicles" class="flex min-h-12 items-center rounded-full bg-ssp-ink px-6 font-semibold text-white">Browse vehicles</NuxtLink>
                <NuxtLink to="/import-request" class="flex min-h-12 items-center rounded-full border-[1.5px] border-ssp-ink px-6 font-semibold">Import a car</NuxtLink>
              </div>
            </template>
          </div>
          <div v-if="heroVehicles.length > 1" class="flex items-center gap-2.5">
            <span class="font-display text-[15px] font-bold text-ssp-muted" aria-live="polite">0{{ slide + 1 }} / 0{{ heroVehicles.length }}</span>
            <button type="button" aria-label="Previous vehicle" class="flex size-12 items-center justify-center rounded-full border-[1.5px] border-ssp-ink bg-white" @click="go(-1)">
              <svg aria-hidden="true" viewBox="0 0 24 24" class="size-[18px]" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 6l-6 6 6 6" /></svg>
            </button>
            <button type="button" aria-label="Next vehicle" class="flex size-12 items-center justify-center rounded-full bg-ssp-ink text-white" @click="go(1)">
              <svg aria-hidden="true" viewBox="0 0 24 24" class="size-[18px]" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6l6 6-6 6" /></svg>
            </button>
          </div>
        </div>

        <div v-if="status === 'pending' || current" class="relative mt-2 h-[280px] sm:h-[420px]">
          <SspWheelLoader v-if="status === 'pending'" class="absolute inset-0" label="Loading vehicles…" />
          <Transition
            v-else-if="current"
            mode="out-in"
            enter-active-class="transition duration-500 ease-out motion-reduce:transition-none"
            enter-from-class="translate-x-8 opacity-0"
            leave-active-class="transition duration-300 ease-in motion-reduce:transition-none"
            leave-to-class="-translate-x-8 opacity-0">
            <NuxtLink :key="current.reference" :to="`/vehicles/${current.reference}`" class="absolute inset-x-[6%] inset-y-0 block">
              <img :src="photoUrl(current, 'image')" :alt="current.title" class="size-full rounded-[28px] object-contain drop-shadow-[0_24px_30px_rgba(18,20,23,0.18)]">
            </NuxtLink>
          </Transition>
          <button
            v-if="heroVehicles.length > 1"
            type="button"
            class="absolute bottom-3 left-0 rounded-full border border-ssp-line bg-white px-4 py-2 text-sm text-ssp-muted"
            @click="paused = !paused">
            {{ paused ? 'Play vehicle motion' : 'Pause vehicle motion' }}
          </button>
          <NuxtLink v-if="current" :to="`/vehicles/${current.reference}`" class="absolute right-0 bottom-3 border-b-2 border-ssp-red pb-1 font-semibold">View this vehicle</NuxtLink>
        </div>
      </div>

      <div class="relative mx-auto max-w-[1000px] px-6 pt-10 pb-12">
        <form role="search" class="flex flex-col gap-2 rounded-[28px] bg-white p-3 shadow-[0_18px_50px_rgba(18,20,23,0.12)] sm:flex-row sm:items-center sm:rounded-full sm:py-2.5 sm:pr-2.5 sm:pl-7" @submit.prevent="submitSearch">
          <label class="flex flex-1 flex-col gap-0.5 px-3 text-[13px] text-ssp-muted sm:border-r sm:border-ssp-line sm:px-0 sm:pr-3">
            Make or model
            <input v-model="searchText" type="search" maxlength="100" placeholder="e.g. Toyota Aqua" class="min-h-9 bg-transparent text-[17px] text-ssp-ink outline-none placeholder:text-[#8a8f96]">
          </label>
          <label class="flex flex-1 flex-col gap-0.5 px-3 text-[13px] text-ssp-muted sm:border-r sm:border-ssp-line sm:px-0 sm:pr-3">
            Fuel
            <select v-model="fuelType" class="min-h-9 bg-transparent text-[17px] text-ssp-ink outline-none">
              <option value="">Any fuel</option>
              <option v-for="option in fuelOptions" :key="option" :value="option">{{ option }}</option>
            </select>
          </label>
          <label class="flex flex-1 flex-col gap-0.5 px-3 text-[13px] text-ssp-muted sm:px-0 sm:pr-3">
            Transmission
            <select v-model="transmission" class="min-h-9 bg-transparent text-[17px] text-ssp-ink outline-none">
              <option value="">Any</option>
              <option v-for="option in transmissionOptions" :key="option" :value="option">{{ option }}</option>
            </select>
          </label>
          <button type="submit" aria-label="Search vehicles" class="flex min-h-14 items-center justify-center gap-2 rounded-full bg-ssp-red px-5 font-semibold text-white hover:bg-ssp-red-dark sm:size-[60px] sm:px-0">
            <svg aria-hidden="true" viewBox="0 0 24 24" class="size-[22px]" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <span class="sm:sr-only">Search</span>
          </button>
        </form>
        <div class="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
          <span class="py-2 text-ssp-muted">Popular:</span>
          <NuxtLink v-for="chip in popular" :key="chip.label" :to="{ path: '/vehicles', query: chip.query }" class="rounded-full border border-[#e3e0db] bg-white px-3.5 py-2 hover:border-ssp-ink">{{ chip.label }}</NuxtLink>
        </div>
      </div>
    </section>

    <section id="makes" aria-labelledby="makes-title" class="mx-auto max-w-[1240px] px-6 pt-14 pb-6">
      <h2 id="makes-title" class="mb-5 text-center text-[13px] font-semibold tracking-[0.16em] text-ssp-muted uppercase">Shop by make</h2>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        <NuxtLink v-for="make in makes" :key="make" :to="{ path: '/vehicles', query: { make } }" class="flex min-h-[72px] items-center justify-center rounded-2xl border border-ssp-line px-2 text-center font-display font-bold hover:border-ssp-ink">
          {{ make }}
        </NuxtLink>
      </div>
    </section>

    <section id="featured" aria-labelledby="featured-title" class="mx-auto max-w-[1240px] px-6 py-12">
      <div class="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="mb-1.5 text-[13px] font-semibold tracking-[0.14em] text-ssp-red uppercase">Our collection</p>
          <h2 id="featured-title" class="font-display text-4xl font-bold tracking-tight">Featured vehicles</h2>
        </div>
        <NuxtLink to="/vehicles" class="font-semibold underline underline-offset-4">View all vehicles</NuxtLink>
      </div>

      <div v-if="status === 'pending'" class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
        <div v-for="n in 4" :key="n" class="flex flex-col gap-2.5">
          <div class="ssp-skeleton aspect-[4/3] rounded-[18px]" />
          <div class="ssp-skeleton h-[18px] w-[70%] rounded-md" />
          <div class="ssp-skeleton h-3.5 w-1/2 rounded-md" />
        </div>
      </div>
      <div v-else-if="status === 'error'" role="alert" class="flex flex-col items-start gap-2 rounded-2xl bg-[#fdecee] p-5 text-sm text-[#7a0d19]">
        <strong>We couldn't load the vehicles.</strong>
        <span>Check your connection and try again.</span>
        <button type="button" class="mt-1 min-h-10 rounded-full border-[1.5px] border-[#7a0d19] px-4 font-semibold" @click="refresh()">Try again</button>
      </div>
      <p v-else-if="!featured.length" class="rounded-2xl bg-ssp-paper p-6 text-ssp-muted">New vehicles are on their way. <NuxtLink to="/import-request" class="font-semibold text-ssp-ink underline">Ask us to import one for you.</NuxtLink></p>
      <div v-else class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <NuxtLink v-for="vehicle in featured" :key="vehicle.reference" :to="`/vehicles/${vehicle.reference}`" class="group flex flex-col gap-3.5">
          <div class="aspect-[4/3] overflow-hidden rounded-[18px] bg-[#f4f2ef]">
            <img v-if="vehicle.thumbnailId" :src="photoUrl(vehicle, 'thumbnail')" :alt="vehicle.title" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none">
            <div v-else class="flex size-full items-center justify-center text-sm text-ssp-muted">Photo coming soon</div>
          </div>
          <div class="flex flex-col gap-1 px-1">
            <h3 class="font-display text-[19px] font-bold">{{ vehicle.title }}</h3>
            <p class="text-sm text-ssp-muted">{{ meta(vehicle) }}</p>
            <p class="mt-1 font-display text-xl font-bold text-ssp-red-dark">LKR {{ formatLkrMinorUnits(vehicle.priceMinor) }}</p>
          </div>
        </NuxtLink>
      </div>
    </section>

    <section aria-label="Why SSP" class="mx-auto max-w-[1240px] px-6 pt-6 pb-16">
      <div class="grid gap-7 rounded-[28px] bg-ssp-ink p-8 text-white sm:grid-cols-2 sm:p-11 lg:grid-cols-4">
        <div v-for="item in why" :key="item.title" class="flex flex-col gap-2 border-l-2 border-ssp-red pl-4">
          <strong class="font-display text-xl">{{ item.title }}</strong>
          <span class="text-[15px] leading-normal text-[#c3c7cc]">{{ item.text }}</span>
        </div>
      </div>
    </section>
  </div>
</template>

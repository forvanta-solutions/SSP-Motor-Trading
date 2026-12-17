<script setup lang="ts">
import { formatLkrForDisplay } from '../../shared/money/lkr'
import type { listPublicCatalogue } from '../../server/services/public/catalogue-list'

type CataloguePage = Awaited<ReturnType<typeof listPublicCatalogue>>
type CatalogueVehicle = CataloguePage['vehicles'][number]

definePageMeta({ layout: 'public' })
const company = useRuntimeConfig().public.company as { address?: string, hours?: string }
useSeoMeta({
  title: 'SSP Motor Trading | Premium vehicles in Sri Lanka',
  description: 'Browse vehicles, import a car from Japan and estimate finance with SSP Motor Trading (Pvt) Ltd in Sri Lanka.',
})

// Cut-out cars that drive across the hero, as on the v1 home page.
const heroVehicles = [
  { name: 'Audi A5', src: '/hero/home-audi-a5-ssp.webp' },
  { name: 'Land Rover Defender 110', src: '/hero/defender-110-silver.webp' },
  { name: 'BMW M4', src: '/hero/bmw-m4-white.webp' },
  { name: 'Mercedes-AMG G63', src: '/hero/mercedes-g63-black.webp' },
  { name: 'Porsche 911', src: '/hero/porsche-911-yellow.webp' },
]
const manufacturers = ['Toyota', 'BMW', 'Audi', 'Mercedes-Benz', 'Land Rover', 'Honda', 'Kia', 'Suzuki', 'Nissan', 'Porsche',
  'Lexus', 'Hyundai', 'Mitsubishi', 'Mazda', 'Volkswagen', 'Range Rover', 'Jaguar', 'Jeep', 'Ford', 'BYD']
const logoFile = (brand: string) => `/manufacturers/${brand.toLowerCase().replace(/ /g, '-')}.webp`

const { data, status, refresh } = await useFetch<CataloguePage>('/api/public/vehicles', { query: { page: 1 } })
const vehicles = computed(() => data.value?.vehicles ?? [])
const featured = computed(() => vehicles.value.slice(0, 4))

// Hero motion: the car drives in, holds in the centre, then drives out to the left.
type Phase = 'initial' | 'enter' | 'center' | 'exit'
const heroIndex = ref(0)
const phase = ref<Phase>('initial')
const heroPaused = ref(false)
const searchFocused = ref(false)
const pageVisible = ref(true)
const reducedMotion = ref(false)
const motionStopped = computed(() => heroPaused.value || searchFocused.value || !pageVisible.value || reducedMotion.value)
let heroTimer: ReturnType<typeof setTimeout> | undefined

function scheduleHero() {
  clearTimeout(heroTimer)
  if (motionStopped.value) return
  const delay = phase.value === 'initial' ? 1200 : phase.value === 'center' ? 4000 : 800
  heroTimer = setTimeout(() => {
    if (phase.value === 'initial' || phase.value === 'enter') phase.value = 'center'
    else if (phase.value === 'center') phase.value = 'exit'
    else {
      heroIndex.value = (heroIndex.value + 1) % heroVehicles.length
      phase.value = 'enter'
    }
  }, delay)
}
watch([phase, motionStopped], scheduleHero)
function onVisibility() { pageVisible.value = !document.hidden }
onMounted(() => {
  reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.addEventListener('visibilitychange', onVisibility)
  scheduleHero()
})
onBeforeUnmount(() => {
  clearTimeout(heroTimer)
  document.removeEventListener('visibilitychange', onVisibility)
})
const currentHero = computed(() => heroVehicles[heroIndex.value]!)

// Live opening status in Sri Lanka time, read from the configured hours (e.g. "Open every day, 8 AM to 10 PM").
const openStatus = ref<{ open: boolean, text: string } | null>(null)
function to24(hour: string, meridiem: string) {
  const value = Number(hour) % 12
  return meridiem.toUpperCase() === 'PM' ? value + 12 : value
}
function updateOpenStatus() {
  const match = /(\d{1,2})\s*(AM|PM)\s*to\s*(\d{1,2})\s*(AM|PM)/i.exec(company.hours ?? '')
  if (!match || !/every day/i.test(company.hours ?? '')) return
  const opens = to24(match[1]!, match[2]!)
  const closes = to24(match[3]!, match[4]!)
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Colombo' }).format(new Date()))
  const open = hour >= opens && hour < closes
  openStatus.value = open
    ? { open, text: `Showroom open now, until ${match[3]} ${match[4]!.toUpperCase()}` }
    : { open, text: `Showroom closed, opens ${match[1]} ${match[2]!.toUpperCase()}` }
}
onMounted(updateOpenStatus)

// Quick search: makes and models come from published stock, with the usual makes as a fallback.
const make = ref('')
const model = ref('')
const fuelType = ref('')
const makeOptions = computed(() => [...new Set([...vehicles.value.map(vehicle => vehicle.make), ...manufacturers])].sort())
const modelOptions = computed(() => [...new Set(vehicles.value
  .filter(vehicle => !make.value || vehicle.make === make.value)
  .map(vehicle => vehicle.model))].sort())
watch(make, () => { model.value = '' })
function onSearchFocusOut(event: FocusEvent) {
  if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) searchFocused.value = false
}
function submitSearch() {
  const query: Record<string, string> = {}
  if (make.value) query.make = make.value
  if (model.value) query.search = model.value
  if (fuelType.value) query.fuelType = fuelType.value
  return navigateTo({ path: '/vehicles', query })
}

const marqueePaused = ref(false)

function photoUrl(vehicle: CatalogueVehicle) {
  return `/api/public/vehicles/${vehicle.reference}/photos/${vehicle.thumbnailId}?variant=thumbnail`
}

const importSteps = [
  'Tell us the make, model and budget.',
  'We find it in Japan and send you the full price.',
  'Follow it online from purchase to our branch.',
]
</script>

<template>
  <div>
    <div class="flex flex-col">
      <section aria-labelledby="hero-title" class="ssp-hero-stage relative -mt-[5.5rem] overflow-hidden pt-[5.5rem] text-white sm:-mt-24 sm:pt-24">
        <div class="relative mx-auto flex min-h-[34rem] max-w-[1240px] flex-col px-6 pb-20 sm:min-h-[clamp(36rem,calc(100svh-2rem),50rem)] sm:pb-24">
          <div class="relative min-h-[13rem] flex-1">
            <div
              class="ssp-hero-visual absolute bottom-0 left-1/2 w-[min(100%,34rem)] -translate-x-1/2 sm:w-[min(78%,50rem)] lg:left-[58%]"
              :class="[`hero-phase-${phase}`, { 'is-motion-paused': motionStopped }]">
              <div class="ssp-hero-car relative">
                <img :key="currentHero.src" :src="currentHero.src" alt="" fetchpriority="high" decoding="async" class="ssp-hero-image relative z-10 block h-auto w-full">
                <span aria-hidden="true" class="ssp-hero-shadow absolute inset-x-[10%] bottom-[9%] h-[8%] rounded-[50%]" />
              </div>
            </div>
          </div>

          <div class="relative z-10 flex flex-col gap-5 pt-6">
            <div>
              <h1 id="hero-title" class="font-display text-[clamp(2.9rem,6.6vw,5.75rem)] leading-[0.92] font-bold tracking-[-0.025em]">
                <span class="sr-only">SSP Motor Trading: </span>Imported from Japan.<br>Ready on the Kandy road.
              </h1>
            </div>
            <div class="flex flex-wrap items-end justify-between gap-4">
              <p class="max-w-[34rem] text-lg leading-relaxed text-[#c4c8ce]">Buy from our showroom stock, or tell us the car you want and we bring it over for you.</p>
              <div class="flex items-center gap-3">
              <p v-if="openStatus" class="flex items-center gap-2.5 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium">
                <span aria-hidden="true" class="size-2 rounded-full" :class="openStatus.open ? 'bg-[#3ccf74] shadow-[0_0_0_4px_rgb(60_207_116/18%)]' : 'bg-ssp-chrome'" />
                {{ openStatus.text }}
              </p>
              <button
                type="button"
                class="flex size-10 items-center justify-center rounded-full border border-white/15 text-[#c4c8ce] hover:text-white"
                :aria-pressed="heroPaused"
                :aria-label="heroPaused ? 'Resume car animation' : 'Pause car animation'"
                @click="heroPaused = !heroPaused">
                <svg v-if="heroPaused" aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z" /></svg>
                <svg v-else aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="5.5" y="4.5" width="4.5" height="15" rx="1" /><rect x="14" y="4.5" width="4.5" height="15" rx="1" /></svg>
              </button>
              </div>
            </div>
          </div>
        </div>
        <span class="sr-only" aria-live="polite">Showing: {{ currentHero.name }}</span>
      </section>

      <form
        aria-label="Search available vehicles"
        class="ssp-hero-search relative z-10 mx-auto -mt-12 grid w-[min(calc(100%-2rem),58rem)] grid-cols-1 gap-1 rounded-[1.75rem] border border-[#e4e6e9] bg-white p-3 shadow-[0_10px_35px_rgb(17_19_21/8%)] sm:min-h-20 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-center sm:rounded-full sm:px-4 sm:py-2.5"
        @focusin="searchFocused = true"
        @focusout="onSearchFocusOut"
        @submit.prevent="submitSearch">
        <label class="flex flex-col gap-1 px-4 py-1.5 sm:border-r sm:border-ssp-line sm:py-0">
          <small class="text-xs font-medium text-[#73777c]">Make</small>
          <select v-model="make" class="min-h-7 bg-transparent text-[.95rem] font-semibold outline-none focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-ssp-red">
            <option value="">All Makes</option>
            <option v-for="option in makeOptions" :key="option" :value="option">{{ option }}</option>
          </select>
        </label>
        <label class="flex flex-col gap-1 px-4 py-1.5 sm:border-r sm:border-ssp-line sm:py-0">
          <small class="text-xs font-medium text-[#73777c]">Model</small>
          <select v-model="model" class="min-h-7 bg-transparent text-[.95rem] font-semibold outline-none focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-ssp-red">
            <option value="">All Models</option>
            <option v-for="option in modelOptions" :key="option" :value="option">{{ option }}</option>
          </select>
        </label>
        <label class="flex flex-col gap-1 px-4 py-1.5 sm:py-0">
          <small class="text-xs font-medium text-[#73777c]">Fuel</small>
          <select v-model="fuelType" class="min-h-7 bg-transparent text-[.95rem] font-semibold outline-none focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-ssp-red">
            <option value="">All Fuel Types</option>
            <option v-for="option in ['Petrol', 'Diesel', 'Hybrid', 'Electric']" :key="option" :value="option">{{ option }}</option>
          </select>
        </label>
        <button type="submit" aria-label="Search vehicles" class="mt-1 flex min-h-13 items-center justify-center gap-2 rounded-full bg-ssp-red font-semibold text-white hover:bg-ssp-red-dark sm:mt-0 sm:size-[3.6rem]">
          <svg aria-hidden="true" viewBox="0 0 24 24" class="size-[22px]" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m15.5 15.5 5 5" /></svg>
          <span class="sm:sr-only">Search</span>
        </button>
      </form>
    </div>

    <section id="makes" aria-label="Vehicle manufacturers" class="pt-7 pb-5">
      <div class="mx-auto mb-4 grid max-w-[1240px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-6">
        <h2 class="col-start-2 font-display text-lg font-bold">Shop by make</h2>
        <button type="button" class="col-start-3 flex size-9 items-center justify-center justify-self-end rounded-full text-ssp-muted hover:bg-ssp-paper hover:text-ssp-ink" :aria-pressed="marqueePaused" :aria-label="marqueePaused ? 'Resume logo scrolling' : 'Pause logo scrolling'" @click="marqueePaused = !marqueePaused">
          <svg v-if="marqueePaused" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z" /></svg>
          <svg v-else aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="5.5" y="4.5" width="4.5" height="15" rx="1" /><rect x="14" y="4.5" width="4.5" height="15" rx="1" /></svg>
        </button>
      </div>
      <div class="ssp-marquee overflow-hidden py-2" :class="{ 'is-paused': marqueePaused }">
        <div class="ssp-marquee-track flex w-max gap-[clamp(1rem,2.5vw,2.5rem)] pr-[clamp(1rem,2.5vw,2.5rem)]">
          <NuxtLink
            v-for="(brand, index) in [...manufacturers, ...manufacturers]"
            :key="`${brand}-${index}`"
            :to="{ path: '/vehicles', query: { make: brand } }"
            :aria-label="`Browse ${brand} vehicles`"
            :tabindex="index >= manufacturers.length ? -1 : undefined"
            :aria-hidden="index >= manufacturers.length ? 'true' : undefined"
            class="group flex w-28 flex-col items-center gap-2">
            <span class="flex size-24 items-center justify-center rounded-full border border-ssp-line bg-white p-3 shadow-[0_3px_12px_rgb(17_19_21/4%)] transition-colors group-hover:border-ssp-red group-focus-visible:border-ssp-red">
              <img :src="logoFile(brand)" alt="" width="72" height="72" loading="lazy" decoding="async" class="size-full object-contain">
            </span>
            <span class="text-xs font-semibold text-ssp-muted group-hover:text-ssp-ink">{{ brand }}</span>
          </NuxtLink>
        </div>
      </div>
    </section>

    <section id="featured" aria-labelledby="featured-title" class="mx-auto max-w-[1240px] px-6 py-12">
      <div class="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="featured-title" class="font-display text-4xl font-bold tracking-tight">In the showroom now</h2>
          <p class="mt-1 text-ssp-muted">Ready to see, test drive and take home.</p>
        </div>
        <NuxtLink to="/vehicles" class="font-semibold underline underline-offset-4">See all vehicles</NuxtLink>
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
      <div v-else-if="!featured.length" class="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-ssp-paper p-6">
        <div>
          <h3 class="font-display text-xl font-bold">No vehicles are listed right now.</h3>
          <p class="text-ssp-muted">Tell us what you have in mind and our team will follow up.</p>
        </div>
        <NuxtLink to="/import-request" class="flex min-h-12 items-center rounded-full bg-ssp-ink px-6 font-semibold text-white">Request a quote</NuxtLink>
      </div>
      <div v-else class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <article v-for="vehicle in featured" :key="vehicle.reference" class="group flex flex-col gap-3.5">
          <NuxtLink :to="`/vehicles/${vehicle.reference}`" :aria-label="`View ${vehicle.title}`" class="relative block aspect-[4/3] overflow-hidden rounded-[18px] bg-[#eef0f2]">
            <img v-if="vehicle.thumbnailId" :src="photoUrl(vehicle)" :alt="vehicle.title" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none">
            <span v-else class="flex size-full items-center justify-center text-sm text-ssp-muted">Photo coming soon</span>
            <span v-if="vehicle.availability === 'coming_soon' || vehicle.availability === 'reserved'" class="absolute top-3 left-3 rounded-full bg-ssp-ink px-2.5 py-1 text-xs font-semibold text-white">{{ vehicle.availability === 'coming_soon' ? 'Arriving soon' : 'Reserved' }}</span>
          </NuxtLink>
          <div class="flex flex-col gap-1 px-1">
            <h3 class="font-display text-[22px] leading-tight font-bold"><NuxtLink :to="`/vehicles/${vehicle.reference}`" class="hover:text-ssp-red">{{ vehicle.title }}</NuxtLink></h3>
            <p class="text-sm text-ssp-muted">{{ [vehicle.manufactureYear, vehicle.fuelType, vehicle.transmission].filter(Boolean).join(', ') }}</p>
            <p class="mt-2 border-t border-ssp-line pt-2.5 font-display text-[22px] font-bold"><span class="mr-1 text-sm font-semibold text-ssp-muted">LKR</span>{{ formatLkrForDisplay(vehicle.priceMinor) }}</p>
          </div>
        </article>
      </div>
    </section>

    <section id="services" aria-labelledby="services-title" class="mx-auto max-w-[1240px] px-6 py-12">
      <h2 id="services-title" class="mb-6 max-w-[640px] font-display text-4xl font-bold tracking-tight">Buy from our showroom, or have one brought from Japan.</h2>
      <div class="grid gap-5 lg:grid-cols-[1fr_1.15fr]">
        <div class="flex flex-col justify-between gap-6 rounded-[28px] border border-ssp-line bg-white p-8">
          <div>
            <h3 class="font-display text-2xl font-bold">From the showroom</h3>
            <p class="mt-2 max-w-[440px] text-ssp-muted">Every car on the site is parked at our branch or on its way. Come in, look it over and take it for a drive. Our customers rate us 5.0 on Google.</p>
            <dl v-if="company.address || company.hours" class="mt-6 grid gap-4 border-t border-ssp-line pt-5 sm:grid-cols-2">
              <div v-if="company.address">
                <dt class="text-[13px] text-ssp-muted">Showroom</dt>
                <dd class="font-semibold">{{ company.address }}</dd>
              </div>
              <div v-if="company.hours">
                <dt class="text-[13px] text-ssp-muted">Opening hours</dt>
                <dd class="font-semibold">{{ company.hours }}</dd>
              </div>
            </dl>
          </div>
          <div class="flex flex-wrap gap-3">
            <NuxtLink to="/vehicles" class="flex min-h-12 items-center rounded-full bg-ssp-ink px-6 font-semibold text-white hover:bg-black">Browse vehicles</NuxtLink>
            <NuxtLink to="/appointments/request" class="flex min-h-12 items-center rounded-full border-[1.5px] border-ssp-ink px-6 font-semibold hover:bg-ssp-ink hover:text-white">Book a visit</NuxtLink>
          </div>
        </div>
        <div class="flex flex-col gap-6 rounded-[28px] bg-ssp-ink p-8 text-white">
          <h3 class="font-display text-2xl font-bold">Imported for you</h3>
          <ol class="flex flex-col gap-4">
            <li v-for="(step, index) in importSteps" :key="step" class="flex items-start gap-4">
              <span class="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/30 font-display text-sm font-bold">{{ index + 1 }}</span>
              <span class="pt-1 text-[#d7dadd]">{{ step }}</span>
            </li>
          </ol>
          <div class="flex flex-wrap items-center gap-x-5 gap-y-3">
            <NuxtLink to="/import-request" class="flex min-h-12 items-center rounded-full bg-ssp-red px-6 font-semibold text-white hover:bg-ssp-red-dark">Request a quote</NuxtLink>
            <NuxtLink to="/track-import" class="font-semibold underline underline-offset-4">Track an import</NuxtLink>
          </div>
        </div>
      </div>
      <p class="mt-5 text-ssp-muted">Paying monthly? <NuxtLink to="/finance" class="font-semibold text-ssp-ink underline underline-offset-4">Work out the payments</NuxtLink> before you call us.</p>
    </section>

    <section aria-labelledby="contact-title" class="mx-auto max-w-[1240px] px-6 pt-6 pb-16">
      <div class="flex flex-wrap items-center justify-between gap-6 rounded-[28px] bg-ssp-ink p-8 text-white sm:p-11">
        <div>
          <h2 id="contact-title" class="font-display text-3xl font-bold">Can't see the car you want?</h2>
          <p class="mt-1 text-[#c3c7cc]">Tell us what you're after and we'll find it, here or in Japan.</p>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <NuxtLink to="/import-request" class="flex min-h-12 items-center rounded-full bg-ssp-red px-6 font-semibold text-white hover:bg-ssp-red-dark">Request a quote</NuxtLink>
          <NuxtLink to="/appointments/request" class="flex min-h-12 items-center rounded-full border-[1.5px] border-white px-6 font-semibold">Book a visit</NuxtLink>
          <NuxtLink to="/contact" class="px-2 font-semibold underline underline-offset-4">Contact us</NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>

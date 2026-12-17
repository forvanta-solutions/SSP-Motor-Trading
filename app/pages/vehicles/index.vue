<script setup lang="ts">
import { formatLkrForDisplay } from '../../../shared/money/lkr'
import type { listPublicCatalogue } from '../../../server/services/public/catalogue-list'

type CataloguePage = Awaited<ReturnType<typeof listPublicCatalogue>>
type CatalogueVehicle = CataloguePage['vehicles'][number]

definePageMeta({ layout: 'public' })
useSeoMeta({ title: 'Vehicles | SSP Motor Trading', description: 'Browse vehicles in the SSP Motor Trading showroom or arriving soon in Sri Lanka.' })

const makes = ['Toyota', 'Honda', 'Suzuki', 'Nissan', 'Mitsubishi', 'Mazda', 'Lexus', 'BMW', 'Audi', 'Mercedes-Benz',
  'Land Rover', 'Range Rover', 'Kia', 'Hyundai', 'Porsche', 'Volkswagen', 'Jaguar', 'Jeep', 'Ford', 'BYD'].sort()
const fuelOptions = ['Petrol', 'Diesel', 'Hybrid', 'Electric']
const transmissionOptions = ['Automatic', 'Manual']
const thisYear = new Date().getFullYear()
const years = Array.from({ length: 30 }, (_, index) => thisYear - index)

// Filters live in the URL so a search can be shared, bookmarked or opened from the home page.
const route = useRoute()
const router = useRouter()
const text = (key: string, max = 100) => (typeof route.query[key] === 'string' ? (route.query[key] as string).slice(0, max) : '')
const year = (key: string) => {
  const value = Number(text(key, 4))
  return Number.isInteger(value) && value >= 1900 && value <= 2100 ? value : undefined
}
const filters = reactive({
  search: text('search'),
  make: text('make', 60),
  fuelType: text('fuelType', 60),
  transmission: text('transmission', 60),
  minYear: year('minYear'),
  maxYear: year('maxYear'),
})
const page = ref(Math.max(1, Number(text('page', 6)) || 1))
const searchInput = ref(filters.search)

const query = computed(() => {
  const result: Record<string, string | number> = { page: page.value }
  for (const [key, value] of Object.entries(filters)) if (value !== '' && value !== undefined) result[key] = value
  return result
})
const { data, status, refresh } = await useFetch<CataloguePage>('/api/public/vehicles', { query })

watch(query, (value) => {
  const next: Record<string, string> = {}
  for (const [key, entry] of Object.entries(value)) if (!(key === 'page' && entry === 1)) next[key] = String(entry)
  router.replace({ query: next })
})
watch(() => ({ ...filters }), () => { page.value = 1 })

function submitSearch() { filters.search = searchInput.value.trim() }
function clearAll() {
  Object.assign(filters, { search: '', make: '', fuelType: '', transmission: '', minYear: undefined, maxYear: undefined })
  searchInput.value = ''
}

const chips = computed(() => {
  const list: Array<{ label: string, clear: () => void }> = []
  if (filters.search) list.push({ label: `“${filters.search}”`, clear: () => { filters.search = ''; searchInput.value = '' } })
  if (filters.make) list.push({ label: filters.make, clear: () => { filters.make = '' } })
  if (filters.fuelType) list.push({ label: filters.fuelType, clear: () => { filters.fuelType = '' } })
  if (filters.transmission) list.push({ label: filters.transmission, clear: () => { filters.transmission = '' } })
  if (filters.minYear) list.push({ label: `From ${filters.minYear}`, clear: () => { filters.minYear = undefined } })
  if (filters.maxYear) list.push({ label: `Up to ${filters.maxYear}`, clear: () => { filters.maxYear = undefined } })
  return list
})

const filtersOpen = ref(false)

const availabilityLabels = {
  available: 'In showroom',
  coming_soon: 'Arriving soon',
  reserved: 'Reserved',
  unavailable: 'Unavailable',
  sold: 'Sold',
} as const

function meta(vehicle: CatalogueVehicle) {
  return [vehicle.manufactureYear, vehicle.fuelType, vehicle.transmission].filter(Boolean).join(' · ')
}
function goToPage(next: number) {
  page.value = next
  if (import.meta.client) window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

const selectClass = 'min-h-11 w-full rounded-[10px] border border-[#cfd3d8] bg-white px-2.5 text-[15px] text-ssp-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ssp-red'
</script>

<template>
  <div class="bg-ssp-paper">
    <div class="ssp-page-head -mt-[4.75rem] pt-[4.75rem] text-white sm:-mt-24 sm:pt-24">
    <section class="mx-auto flex max-w-[1200px] flex-wrap items-end justify-between gap-4 px-6 pt-10 pb-12 sm:pt-12">
      <div class="flex flex-col gap-3">
        <h1 class="font-display text-[clamp(2.75rem,5.2vw,4.4rem)] leading-[0.95] font-bold tracking-[-0.02em]">Vehicles</h1>
        <p class="text-[#b9bec5]">Cars in our showroom or arriving soon.</p>
      </div>
      <form role="search" class="flex w-full max-w-md items-end gap-2 sm:w-auto" @submit.prevent="submitSearch">
        <label class="flex flex-1 flex-col gap-1.5 text-[13px] font-semibold text-[#b9bec5]">
          Search
          <input v-model="searchInput" type="search" maxlength="100" placeholder="Make, model or name" class="min-h-11 w-full rounded-[10px] border border-[#cfd3d8] bg-white px-3 text-[15px] text-ssp-ink sm:w-72">
        </label>
        <button type="submit" class="min-h-11 rounded-[10px] bg-ssp-red px-5 font-semibold text-white hover:bg-ssp-red-dark">Search</button>
      </form>
    </section>
    </div>

    <section class="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 pt-8 pb-14 lg:flex-row lg:items-start">
      <button
        type="button"
        class="flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-[#cfd3d8] bg-white font-semibold lg:hidden"
        aria-controls="vehicle-filters"
        :aria-expanded="filtersOpen"
        @click="filtersOpen = !filtersOpen">
        {{ filtersOpen ? 'Hide filters' : 'Show filters' }}<span v-if="chips.length"> ({{ chips.length }})</span>
      </button>

      <aside
        id="vehicle-filters"
        aria-label="Filters"
        class="flex-col gap-5 rounded-2xl border border-ssp-line bg-white p-5 lg:sticky lg:top-28 lg:flex lg:w-64 lg:shrink-0"
        :class="filtersOpen ? 'flex' : 'hidden'">
        <div class="flex items-center justify-between">
          <h2 class="font-display text-lg font-bold">Filters</h2>
          <button type="button" class="min-h-11 text-sm font-semibold text-ssp-red disabled:text-ssp-muted" :disabled="!chips.length" @click="clearAll">Clear all</button>
        </div>
        <label class="flex flex-col gap-1.5 text-[13px] font-semibold text-ssp-muted">
          Make
          <select v-model="filters.make" :class="selectClass">
            <option value="">All makes</option>
            <option v-if="filters.make && !makes.includes(filters.make)" :value="filters.make">{{ filters.make }}</option>
            <option v-for="option in makes" :key="option" :value="option">{{ option }}</option>
          </select>
        </label>
        <div class="grid grid-cols-2 gap-2">
          <label class="flex flex-col gap-1.5 text-[13px] font-semibold text-ssp-muted">
            Year from
            <select v-model="filters.minYear" :class="selectClass">
              <option :value="undefined">Any</option>
              <option v-for="option in years" :key="option" :value="option" :disabled="!!filters.maxYear && option > filters.maxYear">{{ option }}</option>
            </select>
          </label>
          <label class="flex flex-col gap-1.5 text-[13px] font-semibold text-ssp-muted">
            Year to
            <select v-model="filters.maxYear" :class="selectClass">
              <option :value="undefined">Any</option>
              <option v-for="option in years" :key="option" :value="option" :disabled="!!filters.minYear && option < filters.minYear">{{ option }}</option>
            </select>
          </label>
        </div>
        <fieldset class="flex flex-col gap-2.5">
          <legend class="mb-2.5 text-sm font-bold">Fuel</legend>
          <label v-for="option in ['', ...fuelOptions]" :key="option" class="flex min-h-7 items-center gap-2.5 text-sm">
            <input v-model="filters.fuelType" type="radio" name="fuel" :value="option" class="size-[18px] accent-ssp-red">
            {{ option || 'Any fuel' }}
          </label>
        </fieldset>
        <fieldset class="flex flex-col gap-2.5">
          <legend class="mb-2.5 text-sm font-bold">Transmission</legend>
          <label v-for="option in ['', ...transmissionOptions]" :key="option" class="flex min-h-7 items-center gap-2.5 text-sm">
            <input v-model="filters.transmission" type="radio" name="transmission" :value="option" class="size-[18px] accent-ssp-red">
            {{ option || 'Any' }}
          </label>
        </fieldset>
      </aside>

      <div class="flex min-w-0 flex-1 flex-col gap-5">
        <ul v-if="chips.length" class="flex flex-wrap gap-2" aria-label="Active filters">
          <li v-for="chip in chips" :key="chip.label">
            <button type="button" class="inline-flex min-h-9 items-center gap-2 rounded-full bg-ssp-ink px-3.5 text-sm font-medium text-white hover:bg-black" :aria-label="`Remove filter ${chip.label}`" @click="chip.clear()">
              {{ chip.label }} <span aria-hidden="true">×</span>
            </button>
          </li>
        </ul>

        <div v-if="status === 'pending'" class="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-5" aria-busy="true">
          <span class="sr-only" role="status">Loading vehicles…</span>
          <div v-for="n in 6" :key="n" class="overflow-hidden rounded-2xl border border-ssp-line bg-white" aria-hidden="true">
            <div class="ssp-skeleton aspect-[4/3]" />
            <div class="flex flex-col gap-2 p-4">
              <div class="ssp-skeleton h-[18px] w-[70%] rounded-md" />
              <div class="ssp-skeleton h-3.5 w-1/2 rounded-md" />
              <div class="ssp-skeleton mt-1 h-5 w-[40%] rounded-md" />
            </div>
          </div>
        </div>

        <div v-else-if="status === 'error'" role="alert" class="flex flex-col items-start gap-2 rounded-2xl bg-[#fdecee] p-5 text-sm text-[#7a0d19]">
          <strong>We couldn't load the vehicles.</strong>
          <span>Check your connection and try again.</span>
          <button type="button" class="mt-1 min-h-10 rounded-full border-[1.5px] border-[#7a0d19] px-4 font-semibold" @click="refresh()">Try again</button>
        </div>

        <div v-else-if="!data?.vehicles.length" role="status" class="flex flex-col items-start gap-3 rounded-2xl border border-ssp-line bg-white p-8">
          <h2 class="font-display text-xl font-bold">{{ chips.length ? 'No vehicles match these filters.' : 'No vehicles are listed right now.' }}</h2>
          <p class="text-ssp-muted">Tell us the car you want and we can import it from Japan for you.</p>
          <div class="flex flex-wrap gap-3">
            <NuxtLink to="/import-request" class="flex min-h-11 items-center rounded-full bg-ssp-red px-5 font-semibold text-white hover:bg-ssp-red-dark">Request a quote</NuxtLink>
            <button v-if="chips.length" type="button" class="min-h-11 rounded-full border-[1.5px] border-ssp-ink px-5 font-semibold" @click="clearAll">Clear filters</button>
          </div>
        </div>

        <template v-else>
          <div class="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-5">
            <NuxtLink
              v-for="vehicle in data.vehicles"
              :key="vehicle.reference"
              :to="`/vehicles/${vehicle.reference}`"
              class="group flex flex-col overflow-hidden rounded-2xl border border-ssp-line bg-white text-ssp-ink hover:border-[#cfd3d8] hover:shadow-[0_8px_24px_rgb(17_19_21/8%)]">
              <div class="relative aspect-[4/3] overflow-hidden bg-[#eceef1]">
                <img
                  v-if="vehicle.thumbnailId"
                  :src="`/api/public/vehicles/${vehicle.reference}/photos/${vehicle.thumbnailId}?variant=thumbnail`"
                  :alt="vehicle.title" loading="lazy"
                  class="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none">
                <span v-else class="flex size-full items-center justify-center text-sm text-ssp-muted">Photo coming soon</span>
                <span class="absolute top-3 left-3 rounded-full bg-white px-2.5 py-1 text-xs font-semibold">{{ availabilityLabels[vehicle.availability] }}</span>
              </div>
              <div class="flex flex-col gap-1.5 p-4">
                <h2 class="font-display text-lg font-bold">{{ vehicle.title }}</h2>
                <p class="text-sm text-ssp-muted">{{ meta(vehicle) || `${vehicle.make} ${vehicle.model}` }}</p>
                <p class="mt-1.5 font-display text-xl font-bold">LKR {{ formatLkrForDisplay(vehicle.priceMinor) }}</p>
              </div>
            </NuxtLink>
          </div>

          <nav v-if="page > 1 || data.hasNextPage" aria-label="Pages" class="flex items-center justify-center gap-2 pt-2">
            <button type="button" class="min-h-11 rounded-[10px] border border-[#cfd3d8] bg-white px-4 font-semibold disabled:opacity-40" :disabled="page === 1" @click="goToPage(page - 1)">Previous</button>
            <span class="flex size-11 items-center justify-center rounded-[10px] bg-ssp-ink font-semibold text-white" aria-current="page">{{ page }}</span>
            <button type="button" class="min-h-11 rounded-[10px] border border-[#cfd3d8] bg-white px-4 font-semibold disabled:opacity-40" :disabled="!data.hasNextPage" @click="goToPage(page + 1)">Next</button>
          </nav>
        </template>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { formatLkrMinorUnits } from '../../../shared/money/lkr'
import type { listPublicCatalogue } from '../../../server/services/public/catalogue-list'

type CataloguePage = Awaited<ReturnType<typeof listPublicCatalogue>>

definePageMeta({ layout: 'public' })
useSeoMeta({ title: 'Vehicles | SSP Motor Trading', description: 'Browse published SSP Motor Trading vehicles in Sri Lanka.' })

// Start from the link's query so home page searches and make links open pre-filtered.
const route = useRoute()
const initial = (key: string) => (typeof route.query[key] === 'string' ? (route.query[key] as string).slice(0, 100) : '')
const page = ref(1)
const searchInput = ref(initial('search'))
const search = ref(searchInput.value)
const makeInput = ref(initial('make'))
const fuelInput = ref(initial('fuelType'))
const transmissionInput = ref(initial('transmission'))
const minYearInput = ref('')
const maxYearInput = ref('')
const filters = ref({ make: makeInput.value, fuelType: fuelInput.value, transmission: transmissionInput.value, minYear: undefined as number | undefined, maxYear: undefined as number | undefined })
const { data, status, refresh } = await useFetch<CataloguePage>('/api/public/vehicles', {
  query: computed(() => ({ page: page.value, search: search.value, ...filters.value })),
})

function submitSearch() {
  search.value = searchInput.value.trim()
  filters.value = {
    make: makeInput.value.trim(), fuelType: fuelInput.value.trim(), transmission: transmissionInput.value.trim(),
    minYear: minYearInput.value ? Number(minYearInput.value) : undefined,
    maxYear: maxYearInput.value ? Number(maxYearInput.value) : undefined,
  }
  page.value = 1
}

const availabilityLabels = {
  available: 'Available',
  coming_soon: 'Coming soon',
  reserved: 'Reserved',
  unavailable: 'Unavailable',
  sold: 'Sold',
} as const
</script>

<template>
  <UContainer class="space-y-8 py-12 sm:py-16">
    <div class="space-y-3">
      <h1 class="text-4xl font-semibold tracking-tight">Vehicles</h1>
      <p class="text-[#52615a]">Explore vehicles currently published by SSP Motor Trading.</p>
    </div>
    <form class="flex flex-wrap items-end gap-3" role="search" @submit.prevent="submitSearch">
      <UFormField label="Search vehicles">
        <UInput v-model="searchInput" :maxlength="100" placeholder="Make, model or listing title" />
      </UFormField>
      <UFormField label="Make"><UInput v-model="makeInput" :maxlength="60" placeholder="e.g. Toyota" /></UFormField>
      <UFormField label="Fuel"><UInput v-model="fuelInput" :maxlength="60" placeholder="e.g. Petrol" /></UFormField>
      <UFormField label="Transmission"><UInput v-model="transmissionInput" :maxlength="60" placeholder="e.g. Automatic" /></UFormField>
      <UFormField label="Year from"><UInput v-model="minYearInput" type="number" min="1900" max="2100" /></UFormField>
      <UFormField label="Year to"><UInput v-model="maxYearInput" type="number" min="1900" max="2100" /></UFormField>
      <UButton type="submit">Apply filters</UButton>
    </form>
    <p v-if="status === 'pending'" role="status">Loading vehicles…</p>
    <div v-else-if="status === 'error'" role="alert">
      Vehicles could not be loaded. <UButton variant="link" @click="refresh()">Retry</UButton>
    </div>
    <p v-else-if="!data?.vehicles?.length" role="status">No published vehicles match your search.</p>
    <div v-else class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <article v-for="vehicle in data.vehicles" :key="vehicle.reference" class="overflow-hidden rounded-2xl border border-[#d9dbd5] bg-white">
        <img
          v-if="vehicle.thumbnailId"
          :src="`/api/public/vehicles/${vehicle.reference}/photos/${vehicle.thumbnailId}?variant=thumbnail`"
          :alt="`${vehicle.make} ${vehicle.model}`" class="aspect-[4/3] w-full object-cover" loading="lazy">
        <div v-else class="flex aspect-[4/3] items-center justify-center bg-[#e9ece5] text-sm text-[#52615a]">Photo unavailable</div>
        <div class="space-y-3 p-6">
          <p class="text-xs font-semibold tracking-wider text-[#586b5e] uppercase">{{ vehicle.reference }}</p>
          <h2 class="text-xl font-semibold"><NuxtLink :to="`/vehicles/${vehicle.reference}`" class="hover:underline">{{ vehicle.title }}</NuxtLink></h2>
          <p class="text-sm text-[#52615a]">{{ vehicle.make }} {{ vehicle.model }}<template v-if="vehicle.manufactureYear"> · {{ vehicle.manufactureYear }}</template></p>
          <p v-if="vehicle.description" class="line-clamp-3 whitespace-pre-wrap text-sm text-[#52615a]">{{ vehicle.description }}</p>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-2">
            <span class="font-semibold">LKR {{ formatLkrMinorUnits(vehicle.priceMinor) }}</span>
            <UBadge color="neutral" variant="subtle">{{ availabilityLabels[vehicle.availability] }}</UBadge>
          </div>
        </div>
      </article>
    </div>
    <div v-if="data" class="flex gap-3">
      <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
      <UButton variant="outline" :disabled="!data.hasNextPage" @click="page++">Next</UButton>
    </div>
  </UContainer>
</template>

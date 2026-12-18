<script setup lang="ts">
import { formatLkrForDisplay } from '../../../../shared/money/lkr'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Vehicle inventory', robots: 'noindex, nofollow' })
const { data: session } = await useFetch<{ role: string }>('/api/auth/session', {
  key: 'account-layout-session', server: false,
})
const canRegister = computed(() => session.value?.role === 'ceo' || session.value?.role === 'staff')
const registrationOpen = ref(false)
const reservationVehicle = ref<{ id: string, reference: string } | null>(null)
const canCreateReservation = computed(() => ['ceo', 'manager', 'staff'].includes(session.value?.role ?? ''))

const page = ref(1)
const searchInput = ref('')
const search = ref('')
const sort = ref('reference-asc')
const branchFilter = ref('all')
const branchId = computed(() => branchFilter.value === 'all' ? undefined : branchFilter.value)
const { data: branches, status: branchStatus } = useFetch('/api/inventory/branches', {
  key: 'vehicle-registration-branches',
  server: false,
})
const branchOptions = computed(() => [
  { label: 'All branches', value: 'all' },
  ...(branches.value ?? []).map(branch => ({ label: branch.name, value: branch.id })),
])
const sortOptions = [
  { label: 'Reference ascending', value: 'reference-asc' },
  { label: 'Reference descending', value: 'reference-desc' },
  { label: 'Make and model A–Z', value: 'vehicle-asc' },
]
const { data, status, refresh } = await useFetch('/api/inventory/vehicles', {
  key: 'operational-vehicle-list',
  query: { page, search, sort, branchId },
  server: false,
})

watch([sort, branchFilter], () => {
  page.value = 1
}, { flush: 'sync' })

function applySearch() {
  page.value = 1
  search.value = searchInput.value.trim()
}

function clearSearch() {
  searchInput.value = ''
  applySearch()
}

type ListVehicle = NonNullable<typeof data.value>['vehicles'][number]
const canManage = computed(() => canRegister.value)
const summary = computed(() => data.value?.summary)
const stats = computed(() => summary.value ? [
  ['Available', summary.value.available], ['Reserved', summary.value.reserved], ['Sale in progress', summary.value.saleInProgress],
  ['Sold', summary.value.sold], ['Handed Over', summary.value.handedOver], ['Archived', summary.value.archived],
  ['Published', summary.value.published], ['Draft', summary.value.draft],
] as const : [])

function stockStatus(vehicle: ListVehicle) {
  if (vehicle.restriction === 'archived') return ['archived', 'Archived']
  if (vehicle.saleFinancialStatus === 'handed_over') return ['handed_over', 'Handed over']
  if (vehicle.saleFinancialStatus === 'sold') return ['sold', 'Sold']
  if (vehicle.saleFinancialStatus === 'sale_in_progress') return ['sale', 'Sale in progress']
  if (vehicle.allocated) return ['reserved', 'Reserved']
  if (vehicle.restriction === 'unavailable') return ['unavailable', 'Unavailable']
  if (vehicle.listPriceMinor === null) return ['pending', 'Awaiting price']
  return ['available', 'Available']
}
const price = (minor: number | null) => minor === null ? '—' : `LKR ${formatLkrForDisplay(BigInt(minor))}`
const thumbnail = (vehicle: ListVehicle) => `/api/inventory/vehicles/${vehicle.id}/photos/${vehicle.thumbnailPhotoId}?variant=thumbnail`

async function onRegistered() {
  searchInput.value = ''
  search.value = ''
  branchFilter.value = 'all'
  sort.value = 'reference-desc'
  page.value = 1
  await refresh()
}
</script>

<template>
  <main class="v1-page inventory-page staff-inventory inventory-portal">
    <section class="cars-hero">
      <p class="eyebrow">{{ canManage ? 'STOCK MANAGEMENT' : 'INVENTORY REVIEW' }}</p>
      <h1>Vehicle inventory</h1>
      <p>{{ canManage ? 'Manage vehicle records, stock status and public listings.' : 'Review vehicle records. Your role cannot register vehicles.' }}</p>
    </section>
    <section v-if="stats.length" class="inventory-stats" aria-label="Inventory statistics">
      <div v-for="[label, count] in stats" :key="label"><span>{{ label }}</span><strong>{{ count }}</strong></div>
    </section>
    <form class="inventory-filters" aria-label="Filter inventory" @submit.prevent="applySearch">
      <label class="inventory-search">Search
        <span class="inventory-search-row">
          <input v-model="searchInput" type="search" maxlength="100" placeholder="Reference, make or model">
          <button type="submit" class="inventory-secondary" :disabled="status === 'pending'">Search</button>
          <button v-if="search" type="button" class="inventory-text-button" :disabled="status === 'pending'" @click="clearSearch">Clear</button>
        </span>
      </label>
      <label v-if="branchStatus === 'success' && branchOptions.length > 1">Branch
        <select v-model="branchFilter" :disabled="status === 'pending'">
          <option v-for="option in branchOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </label>
      <label>Sort by
        <select v-model="sort" :disabled="status === 'pending'">
          <option v-for="option in sortOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </label>
      <button v-if="canRegister" type="button" class="inventory-primary" @click="registrationOpen = true">+ Add vehicle</button>
    </form>
    <p v-if="branchStatus === 'error' && status === 'success'" class="inventory-message" role="status">Branch filter unavailable.</p>
    <UModal v-if="canRegister" v-model:open="registrationOpen" scrollable :dismissible="false" :close="false" title="Register vehicle" :ui="{ content: 'sm:max-w-2xl' }">
      <template #body>
        <VehicleRegistrationForm v-if="registrationOpen" in-dialog @registered="onRegistered" @close="registrationOpen = false" />
      </template>
    </UModal>
    <section class="inventory-table-wrap" aria-live="polite">
      <p v-if="status === 'pending' || status === 'idle'" class="inventory-empty"><SspWheelLoader inline label="Loading vehicles…" /></p>
      <p v-else-if="status === 'error'" class="inventory-empty" role="alert">Vehicle inventory is unavailable. Check your session and permissions.</p>
      <template v-else-if="data">
        <p v-if="!data.vehicles.length" class="inventory-empty">{{ search || branchId ? 'No vehicles match these filters.' : 'No vehicle records yet.' }}{{ !search && !branchId && canManage ? ' Add a vehicle to start building inventory.' : '' }}</p>
        <table v-else class="inventory-table">
          <thead>
            <tr><th scope="col">Vehicle</th><th scope="col">Reference</th><th scope="col">Branch</th><th scope="col">Condition</th><th scope="col">Availability</th><th scope="col">Publication</th><th scope="col">Price</th><th scope="col">Actions</th></tr>
          </thead>
          <tbody>
            <tr v-for="vehicle in data.vehicles" :key="vehicle.id">
              <td>
                <div class="inventory-vehicle-cell">
                  <img v-if="vehicle.thumbnailPhotoId" :src="thumbnail(vehicle)" alt="" loading="lazy">
                  <span v-else class="inventory-image-placeholder">SSP</span>
                  <span>
                    <strong>{{ [vehicle.manufactureYear, vehicle.make, vehicle.model].filter(Boolean).join(' ') }}</strong>
                    <small>{{ vehicle.grade || 'Standard' }}{{ vehicle.mileageKm !== null ? ` · ${vehicle.mileageKm.toLocaleString('en-LK')} km` : '' }}</small>
                  </span>
                </div>
              </td>
              <td class="inventory-nowrap">{{ vehicle.reference }}</td>
              <td>{{ vehicle.branch }}</td>
              <td class="inventory-condition">{{ vehicle.condition || '—' }}</td>
              <td><span class="stock-status" :class="`stock-${stockStatus(vehicle)[0]}`">{{ stockStatus(vehicle)[1] }}</span></td>
              <td><span class="publication-status" :class="vehicle.published ? 'publication-published' : 'publication-draft'">{{ vehicle.published ? 'Published' : 'Draft' }}</span></td>
              <td class="inventory-nowrap">{{ price(vehicle.listPriceMinor) }}</td>
              <td>
                <div class="inventory-actions">
                  <NuxtLink class="inventory-secondary" :to="`/inventory/vehicles/${vehicle.id}`">Details</NuxtLink>
                  <button
                    v-if="canCreateReservation && vehicle.canReserve"
                    type="button"
                    class="inventory-secondary"
                    :aria-label="`Reserve ${vehicle.reference}`"
                    @click="reservationVehicle = { id: vehicle.id, reference: vehicle.reference }"
                  >Reserve</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        <nav aria-label="Vehicle inventory pages" class="inventory-pagination">
          <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
          <span>Page {{ page }}</span>
          <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</button>
        </nav>
      </template>
    </section>
    <UModal
      :open="reservationVehicle !== null"
      scrollable
      :dismissible="false"
      :close="false"
      :title="reservationVehicle ? `Reserve ${reservationVehicle.reference}` : 'Reserve vehicle'"
      :ui="{ content: 'sm:max-w-2xl' }"
    >
      <template #body>
        <template v-if="reservationVehicle">
          <VehicleReservationForm :key="reservationVehicle.id" :vehicle-id="reservationVehicle.id" @reserved="refresh()" />
          <UButton class="mt-4" variant="outline" @click="reservationVehicle = null">Close</UButton>
        </template>
      </template>
    </UModal>
  </main>
</template>

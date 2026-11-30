<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Vehicle inventory', robots: 'noindex, nofollow' })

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
const { data, status } = await useFetch('/api/inventory/vehicles', {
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
</script>

<template>
  <main class="mx-auto max-w-5xl space-y-6 px-4 py-10">
    <h1 class="text-2xl font-semibold">Vehicle inventory</h1>
    <form class="flex flex-wrap items-end gap-3" @submit.prevent="applySearch">
      <UFormField label="Search by reference, make, or model">
        <UInput v-model="searchInput" type="search" :maxlength="100" />
      </UFormField>
      <UButton type="submit" :disabled="status === 'pending'">Search</UButton>
      <UButton v-if="search" type="button" variant="ghost" :disabled="status === 'pending'" @click="clearSearch">Clear</UButton>
    </form>
    <UFormField v-if="branchStatus === 'success' && branchOptions.length > 1" label="Branch">
      <USelect v-model="branchFilter" :items="branchOptions" :disabled="status === 'pending'" />
    </UFormField>
    <p v-else-if="branchStatus === 'error' && status === 'success'" role="status">Branch filter unavailable.</p>
    <UFormField label="Sort by">
      <USelect v-model="sort" :items="sortOptions" :disabled="status === 'pending'" />
    </UFormField>
    <p v-if="status === 'pending' || status === 'idle'" role="status">Loading vehicles…</p>
    <p v-else-if="status === 'error'" role="alert">Vehicle inventory is unavailable. Check your session and permissions.</p>
    <template v-else-if="data">
      <div v-if="data.vehicles.length" class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead>
            <tr class="border-b border-default">
              <th scope="col" class="p-3">Reference</th>
              <th scope="col" class="p-3">Vehicle</th>
              <th scope="col" class="p-3">Branch</th>
              <th scope="col" class="p-3">Sale status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr v-for="vehicle in data.vehicles" :key="vehicle.id">
              <td class="whitespace-nowrap p-3">
                <NuxtLink :to="`/inventory/vehicles/${vehicle.id}`" class="text-primary underline">{{ vehicle.reference }}</NuxtLink>
              </td>
              <td class="p-3">{{ vehicle.make }} {{ vehicle.model }} {{ vehicle.grade }}</td>
              <td class="p-3">{{ vehicle.branch }}</td>
              <td class="p-3">{{ vehicle.saleFinancialStatus === 'handed_over' ? 'Handed over' : vehicle.saleFinancialStatus === 'sold' ? 'Sold' : vehicle.saleFinancialStatus === 'sale_in_progress' ? 'Sale in progress' : '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else>{{ search || branchId ? 'No vehicles match your filters.' : 'No vehicles on this page.' }}</p>
      <nav aria-label="Vehicle inventory pages" class="flex items-center gap-3">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</UButton>
      </nav>
    </template>
  </main>
</template>

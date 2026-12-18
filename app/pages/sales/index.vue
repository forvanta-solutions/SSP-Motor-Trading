<script setup lang="ts">
import { businessTimeZone } from '../../../shared/time/colombo'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Sales', robots: 'noindex, nofollow' })

const page = ref(1)
const searchInput = ref('')
const search = ref('')
const statusFilter = ref<'all' | 'draft' | 'confirmed' | 'completed' | 'cancellation_pending' | 'expired' | 'cancelled'>('all')
const statusOptions: { label: string, value: typeof statusFilter.value }[] = [
  { label: 'All statuses', value: 'all' },
  { label: 'Draft', value: 'draft' },
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'Completed', value: 'completed' },
  { label: 'Cancellation pending', value: 'cancellation_pending' },
  { label: 'Expired', value: 'expired' },
  { label: 'Cancelled', value: 'cancelled' },
]
watch(statusFilter, () => { page.value = 1 }, { flush: 'sync' })

const { data, status, error, refresh } = await useFetch('/api/sales', {
  key: 'internal-sale-list',
  method: 'GET',
  query: { page, search, status: statusFilter },
  server: false,
})

function applySearch() {
  page.value = 1
  search.value = searchInput.value.trim()
}

function clearSearch() {
  searchInput.value = ''
  applySearch()
}

const expiryFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: businessTimeZone,
})
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-5 px-4 py-10">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold">Sales</h1>
      <div v-if="data && !error" class="flex flex-wrap gap-2">
        <UButton to="/sales/new">New sale</UButton>
        <UButton to="/sales/from-import" variant="outline">New import-linked sale</UButton>
      </div>
    </div>
    <form v-if="data && !error" class="flex flex-wrap items-end gap-3" @submit.prevent="applySearch">
      <UFormField label="Sale, customer, or vehicle reference">
        <UInput v-model="searchInput" type="search" :maxlength="32" />
      </UFormField>
      <UButton type="submit" :disabled="status === 'pending'">Search</UButton>
      <UButton v-if="search" type="button" variant="ghost" :disabled="status === 'pending'" @click="clearSearch">Clear</UButton>
    </form>
    <UFormField v-if="data && !error" label="Sale status">
      <USelect v-model="statusFilter" :items="statusOptions" :disabled="status === 'pending'" />
    </UFormField>
    <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading sales…" />
    <div v-else-if="error" class="space-y-3">
      <p role="alert">Sales could not be loaded. Check your session and permissions.</p>
      <UButton v-if="error.statusCode === 401" to="/sign-in">Sign in</UButton>
      <UButton v-else-if="error.statusCode !== 403" variant="outline" @click="refresh()">Try again</UButton>
    </div>
    <template v-else-if="data">
      <p v-if="!data.sales.length" role="status">
        {{ search || statusFilter !== 'all' ? 'No sales match your filters.' : 'No sales on this page.' }}
      </p>
      <ul v-else class="divide-y divide-default">
        <li v-for="sale in data.sales" :key="sale.id" class="flex flex-wrap justify-between gap-2 py-3">
          <div class="space-y-1">
            <p class="font-medium">
              <NuxtLink :to="`/sales/${sale.id}`" class="text-primary underline">{{ sale.reference }}</NuxtLink>
              · <span class="capitalize">{{ sale.status.replaceAll('_', ' ') }}</span>
            </p>
            <p class="text-sm">{{ sale.vehicleMake }} {{ sale.vehicleModel }} · {{ sale.vehicleReference }}</p>
            <p class="text-sm">Customer {{ sale.customerReference }}</p>
          </div>
          <p v-if="sale.status === 'draft' && sale.expiresAt !== null" class="text-sm">Draft expiry {{ expiryFormatter.format(sale.expiresAt) }} (Sri Lanka time)</p>
        </li>
      </ul>
      <nav v-if="page > 1 || data.hasNextPage" aria-label="Sales pages" class="flex items-center gap-3">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</UButton>
      </nav>
    </template>
  </main>
</template>

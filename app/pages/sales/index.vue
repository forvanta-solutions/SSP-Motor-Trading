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
  <main class="v1-page workspace-page reservation-page">
    <header class="workspace-hero workspace-hero-row">
      <div>
        <p class="eyebrow">SALES DIRECTORY</p>
        <h1>Sales</h1>
        <p class="workspace-description">Draft, confirm and follow every vehicle sale through to handover.</p>
      </div>
      <div v-if="data && !error" class="workspace-hero-actions">
        <NuxtLink to="/sales/new" class="primary-button">+ New sale</NuxtLink>
        <NuxtLink to="/sales/from-import" class="inventory-secondary">New import-linked sale</NuxtLink>
      </div>
    </header>
    <form v-if="data && !error" class="reservation-toolbar" @submit.prevent="applySearch">
      <label>Search
        <span class="inventory-search-row">
          <input v-model="searchInput" type="search" maxlength="32" placeholder="Sale, customer, or vehicle reference">
          <button type="submit" class="inventory-secondary" :disabled="status === 'pending'">Search</button>
          <button v-if="search" type="button" class="inventory-text-button" :disabled="status === 'pending'" @click="clearSearch">Clear</button>
        </span>
      </label>
      <label>Status
        <select v-model="statusFilter" :disabled="status === 'pending'">
          <option v-for="option in statusOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </label>
      <span>{{ data.sales.length }} {{ data.sales.length === 1 ? 'record' : 'records' }} on this page</span>
    </form>
    <p v-if="status === 'idle' || status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading sales…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>Sales could not be loaded</h2>
      <p role="alert">Check your session and permissions.</p>
      <p class="reservation-empty-actions">
        <NuxtLink v-if="error.statusCode === 401" class="primary-button" to="/sign-in">Sign in</NuxtLink>
        <button v-else-if="error.statusCode !== 403" type="button" class="inventory-secondary" @click="refresh()">Try again</button>
      </p>
    </div>
    <template v-else-if="data">
      <div v-if="!data.sales.length" class="reservation-empty" role="status">
        <h2>No sales found</h2>
        <p>{{ search || statusFilter !== 'all' ? 'No sales match your filters.' : 'Draft and confirmed sales will appear here.' }}</p>
      </div>
      <div v-else class="reservation-table-wrap">
        <table class="reservation-table">
          <thead>
            <tr><th scope="col">Sale</th><th scope="col">Vehicle</th><th scope="col">Customer</th><th scope="col">Status</th><th scope="col">Draft expiry</th></tr>
          </thead>
          <tbody>
            <tr v-for="sale in data.sales" :key="sale.id" tabindex="0" @click="navigateTo(`/sales/${sale.id}`)" @keydown.enter="navigateTo(`/sales/${sale.id}`)">
              <td><NuxtLink :to="`/sales/${sale.id}`" class="reservation-link" @click.stop><strong>{{ sale.reference }}</strong></NuxtLink></td>
              <td>{{ sale.vehicleMake }} {{ sale.vehicleModel }}<small>{{ sale.vehicleReference }}</small></td>
              <td>{{ sale.customerReference }}</td>
              <td><span class="reservation-status" :class="`is-${sale.status}`">{{ sale.status.replaceAll('_', ' ') }}</span></td>
              <td>
                <template v-if="sale.status === 'draft' && sale.expiresAt !== null">{{ expiryFormatter.format(sale.expiresAt) }}<small>Sri Lanka time</small></template>
                <span v-else class="sale-muted">None</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <nav v-if="page > 1 || data.hasNextPage" class="inventory-pagination" aria-label="Sales pages">
        <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
        <span>Page {{ page }}</span>
        <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</button>
      </nav>
    </template>
  </main>
</template>

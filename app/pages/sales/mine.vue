<script setup lang="ts">
import { formatLkrForDisplay } from '../../../shared/money/lkr'
import { businessTimeZone } from '../../../shared/time/colombo'
import type { RepresentativeSaleStatus, RepresentativeSalesPage } from '../../../shared/validation/sales-overview'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'My sales', robots: 'noindex, nofollow' })

const page = ref(1)
const searchInput = ref('')
const search = ref('')
const statusFilter = ref<'all' | RepresentativeSaleStatus>('all')
watch(statusFilter, () => { page.value = 1 }, { flush: 'sync' })

const { data, status, error, refresh } = await useFetch<RepresentativeSalesPage>('/api/my-sales', {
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

const statusLabels: Record<RepresentativeSaleStatus, string> = {
  open: 'Open draft',
  confirmed: 'Confirmed',
  cancellation_pending: 'Cancellation pending',
  completed: 'Completed',
  expired: 'Expired',
  cancelled: 'Cancelled',
}
const statusClasses: Record<RepresentativeSaleStatus, string> = {
  open: 'is-pending',
  confirmed: 'is-confirmed',
  cancellation_pending: 'is-pending',
  completed: 'is-confirmed',
  expired: 'is-released',
  cancelled: 'is-released',
}
const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: businessTimeZone })
</script>

<template>
  <main class="v1-page workspace-page reservation-page">
    <header class="workspace-hero">
      <p class="eyebrow">REPRESENTATIVE WORKSPACE</p>
      <h1>My sales</h1>
      <p class="workspace-description">Only sales assigned to your representative account appear here.</p>
    </header>
    <form class="reservation-toolbar my-sales-toolbar" @submit.prevent="applySearch">
      <label>Search
        <span class="inventory-search-row">
          <input v-model="searchInput" type="search" maxlength="64" placeholder="Sale, vehicle or customer">
          <button type="submit" class="inventory-secondary" :disabled="status === 'pending'">Search</button>
          <button v-if="search" type="button" class="inventory-text-button" :disabled="status === 'pending'" @click="clearSearch">Clear</button>
        </span>
      </label>
      <label>Status
        <select v-model="statusFilter" :disabled="status === 'pending'">
          <option value="all">All statuses</option>
          <option v-for="(label, value) in statusLabels" :key="value" :value="value">{{ label }}</option>
        </select>
      </label>
      <span v-if="data" class="my-sales-count">{{ data.total }} {{ data.total === 1 ? 'sale' : 'sales' }}</span>
    </form>
    <p v-if="status === 'idle' || status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading your sales…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>Your sales could not be loaded</h2>
      <p role="alert">Check your session and permissions.</p>
      <p class="reservation-empty-actions">
        <NuxtLink v-if="error.statusCode === 401" class="primary-button" to="/sign-in">Sign in</NuxtLink>
        <button v-else-if="error.statusCode !== 403" type="button" class="inventory-secondary" @click="refresh()">Try again</button>
      </p>
    </div>
    <template v-else-if="data">
      <div v-if="!data.sales.length" class="reservation-empty" role="status">
        <h2>No assigned sales found</h2>
        <p v-if="search || statusFilter !== 'all'">Try another search or status.</p>
        <p v-else>Ask the MD or CEO to assign your representative account to a sale.</p>
      </div>
      <div v-else class="reservation-table-wrap">
        <table class="reservation-table">
          <thead>
            <tr><th scope="col">Sale</th><th scope="col">Vehicle</th><th scope="col">Customer</th><th scope="col">Sale price</th><th scope="col">Status</th></tr>
          </thead>
          <tbody>
            <tr v-for="sale in data.sales" :key="sale.id">
              <td><strong>{{ sale.reference }}</strong><small>Created {{ dateFormatter.format(sale.createdAt) }}</small></td>
              <td>{{ sale.vehicle }}<small>{{ sale.vehicleReference }}</small></td>
              <td>{{ sale.customerName }}</td>
              <td class="inventory-nowrap">LKR {{ formatLkrForDisplay(sale.sellingPriceMinor) }}</td>
              <td><span class="reservation-status" :class="statusClasses[sale.status]">{{ statusLabels[sale.status] }}</span></td>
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

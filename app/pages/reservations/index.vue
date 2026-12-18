<script setup lang="ts">
import { businessTimeZone } from '../../../shared/time/colombo'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Reservations', robots: 'noindex, nofollow' })

const page = ref(1)
const searchInput = ref('')
const search = ref('')
const statusFilter = ref('all')
const statusOptions = [
  { label: 'All statuses', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Expired', value: 'expired' },
  { label: 'Cancelled', value: 'cancelled' },
  { label: 'Converted', value: 'converted' },
]
watch(statusFilter, () => {
  page.value = 1
}, { flush: 'sync' })
const { data, status, error, refresh } = await useFetch('/api/reservations', {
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
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: businessTimeZone,
})
</script>

<template>
  <main class="v1-page workspace-page reservation-page">
    <header class="workspace-hero">
      <p class="eyebrow">VEHICLE HOLDS</p>
      <h1>Reservations</h1>
      <p class="workspace-description">Track vehicles held for customers until they expire, are cancelled or become a sale.</p>
    </header>
    <form v-if="data && !error" class="reservation-toolbar" @submit.prevent="applySearch">
      <label>Search
        <span class="inventory-search-row">
          <input v-model="searchInput" type="search" maxlength="32" placeholder="Reservation, customer or vehicle reference">
          <button type="submit" class="inventory-secondary" :disabled="status === 'pending'">Search</button>
          <button v-if="search" type="button" class="inventory-text-button" :disabled="status === 'pending'" @click="clearSearch">Clear</button>
        </span>
      </label>
      <label>Status
        <select v-model="statusFilter" :disabled="status === 'pending'">
          <option v-for="option in statusOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </label>
      <span>{{ data.reservations.length }} {{ data.reservations.length === 1 ? 'record' : 'records' }} on this page</span>
    </form>
    <p v-if="status === 'idle' || status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading reservations…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>Reservations could not be loaded</h2>
      <p role="alert">Check your session and permissions.</p>
      <p class="reservation-empty-actions">
        <NuxtLink v-if="error.statusCode === 401" class="primary-button" to="/sign-in">Sign in</NuxtLink>
        <button v-else-if="error.statusCode !== 403" type="button" class="inventory-secondary" @click="refresh()">Try again</button>
      </p>
    </div>
    <template v-else-if="data">
      <div v-if="!data.reservations.length" class="reservation-empty" role="status">
        <h2>No reservations found</h2>
        <p>{{ search || statusFilter !== 'all' ? 'Try a different search or filter.' : 'Reservations appear here after a vehicle is reserved from inventory.' }}</p>
      </div>
      <div v-else class="reservation-table-wrap">
        <table class="reservation-table">
          <thead>
            <tr><th scope="col">Reference</th><th scope="col">Vehicle</th><th scope="col">Customer</th><th scope="col">Status</th><th scope="col">Expires</th></tr>
          </thead>
          <tbody>
            <tr v-for="reservation in data.reservations" :key="reservation.id" tabindex="0" @click="navigateTo(`/reservations/${reservation.id}`)" @keydown.enter="navigateTo(`/reservations/${reservation.id}`)">
              <td><NuxtLink :to="`/reservations/${reservation.id}`" class="reservation-link" @click.stop><strong>{{ reservation.reference }}</strong></NuxtLink></td>
              <td><NuxtLink :to="`/inventory/vehicles/${reservation.vehicleId}`" class="reservation-link" @click.stop>{{ reservation.vehicleReference }}</NuxtLink></td>
              <td>{{ reservation.customerName }}<small>{{ reservation.customerReference }}</small></td>
              <td><span class="reservation-status" :class="`is-${reservation.status}`">{{ reservation.status }}</span></td>
              <td>{{ expiryFormatter.format(reservation.expiresAt) }}<small v-if="reservation.expiryReminder" class="reservation-expiring">Expires within 24 hours</small><small v-else>Sri Lanka time</small></td>
            </tr>
          </tbody>
        </table>
      </div>
      <nav v-if="page > 1 || data.hasNextPage" class="inventory-pagination" aria-label="Reservation pages">
        <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
        <span>Page {{ page }}</span>
        <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</button>
      </nav>
    </template>
  </main>
</template>

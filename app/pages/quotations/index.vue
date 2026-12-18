<script setup lang="ts">
import { businessTimeZone } from '../../../shared/time/colombo'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Quotations', robots: 'noindex, nofollow' })

const page = ref(1)
const searchInput = ref('')
const search = ref('')
const type = ref<'all' | 'local' | 'import'>('all')
const statusFilter = ref<'all' | 'draft' | 'approved' | 'rejected' | 'expired' | 'cancelled'>('all')
const typeOptions: { label: string, value: typeof type.value }[] = [
  { label: 'All types', value: 'all' },
  { label: 'Local', value: 'local' },
  { label: 'Import', value: 'import' },
]
const statusOptions: { label: string, value: typeof statusFilter.value }[] = [
  { label: 'All statuses', value: 'all' },
  { label: 'Draft', value: 'draft' },
  { label: 'Approved', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'Expired', value: 'expired' },
  { label: 'Cancelled', value: 'cancelled' },
]
watch([type, statusFilter], () => { page.value = 1 }, { flush: 'sync' })
const { data, status, error, refresh } = await useFetch('/api/quotations', {
  method: 'GET',
  query: { page, search, type, status: statusFilter },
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

const validityFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: businessTimeZone })
</script>

<template>
  <main class="v1-page quotation-page">
    <div class="quotation-page-heading">
      <div>
        <p class="eyebrow">CUSTOMER DOCUMENTS</p>
        <h2>Quotations</h2>
        <p>Prepare, issue and review customer price quotations.</p>
      </div>
      <NuxtLink v-if="data && !error" to="/quotations/new" class="primary-button">+ Create quotation</NuxtLink>
    </div>
    <div v-if="data && !error" class="quotation-status-tabs" role="group" aria-label="Filter quotation status">
      <button v-for="option in statusOptions" :key="option.value" type="button" :class="{ 'is-active': statusFilter === option.value }" :aria-pressed="statusFilter === option.value" :disabled="status === 'pending'" @click="statusFilter = option.value">
        {{ option.value === 'all' ? 'All' : option.label }}
      </button>
    </div>
    <form v-if="data && !error" class="quotation-toolbar" @submit.prevent="applySearch">
      <label>Search
        <span class="inventory-search-row">
          <input v-model="searchInput" type="search" maxlength="32" placeholder="Quotation or customer reference">
          <button type="submit" class="inventory-secondary" :disabled="status === 'pending'">Search</button>
          <button v-if="search" type="button" class="inventory-text-button" :disabled="status === 'pending'" @click="clearSearch">Clear</button>
        </span>
      </label>
      <label class="quotation-type-filter">Quotation type
        <select v-model="type" :disabled="status === 'pending'">
          <option v-for="option in typeOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </label>
    </form>
    <p v-if="status === 'idle' || status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading quotations…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>Quotations could not be loaded</h2>
      <p role="alert">Check your session and permissions.</p>
      <p class="reservation-empty-actions">
        <NuxtLink v-if="error.statusCode === 401" class="primary-button" to="/sign-in">Sign in</NuxtLink>
        <button v-else-if="error.statusCode !== 403" type="button" class="inventory-secondary" @click="refresh()">Try again</button>
      </p>
    </div>
    <template v-else-if="data">
      <div v-if="!data.quotations.length" class="reservation-empty" role="status">
        <h2>No quotations found</h2>
        <p>{{ search || type !== 'all' || statusFilter !== 'all' ? 'No quotations match your filters.' : 'No quotations on this page.' }}</p>
      </div>
      <div v-else class="quotation-table-wrap reservation-table-wrap">
        <table class="reservation-table quotation-table">
          <thead>
            <tr><th scope="col">Quotation no.</th><th scope="col">Type</th><th scope="col">Customer</th><th scope="col">Vehicle</th><th scope="col">Revision</th><th scope="col">Validity</th><th scope="col">Status</th></tr>
          </thead>
          <tbody>
            <tr v-for="quotation in data.quotations" :key="quotation.id" tabindex="0" @click="navigateTo(`/quotations/${quotation.id}`)" @keydown.enter="navigateTo(`/quotations/${quotation.id}`)">
              <td><NuxtLink :to="`/quotations/${quotation.id}`" class="quotation-reference" @click.stop>{{ quotation.reference }}</NuxtLink></td>
              <td class="capitalize">{{ quotation.type }}</td>
              <td>{{ quotation.customerReference }}</td>
              <td v-if="quotation.vehicleReference">{{ quotation.vehicleReference }}<small>Stock vehicle</small></td>
              <td v-else class="is-wrap whitespace-pre-wrap break-words">{{ quotation.vehicleRequirements }}<small>Manual vehicle details</small></td>
              <td>{{ quotation.revision }}</td>
              <td>{{ validityFormatter.format(quotation.expiresAt - 1) }}<small>Sri Lanka date</small></td>
              <td><span class="quotation-status" :class="`is-${quotation.status}`">{{ quotation.status }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <nav v-if="page > 1 || data.hasNextPage" class="inventory-pagination" aria-label="Quotation pages">
        <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
        <span>Page {{ page }}</span>
        <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</button>
      </nav>
    </template>
  </main>
</template>

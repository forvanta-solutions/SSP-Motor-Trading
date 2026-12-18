<script setup lang="ts">
import { businessTimeZone } from '../../../shared/time/colombo'
import { activityEntityTypes, type ActivityLogPage, type ActivityLogRow } from '../../../shared/validation/activity-log'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Activity log', robots: 'noindex, nofollow' })

const page = ref(1)
const form = reactive({ search: '', entity: 'all' as 'all' | typeof activityEntityTypes[number], from: '', to: '' })
const filters = ref({ search: '', entity: 'all' as typeof form.entity, from: '', to: '' })
const query = computed(() => ({
  page: page.value,
  search: filters.value.search,
  entity: filters.value.entity,
  ...(filters.value.from ? { from: filters.value.from } : {}),
  ...(filters.value.to ? { to: filters.value.to } : {}),
}))
const { data, status, error, refresh } = await useFetch<ActivityLogPage>('/api/activity', { query, server: false })

const rangeError = computed(() => form.from && form.to && form.from > form.to ? 'From must be on or before To.' : '')
function applyFilters() {
  if (rangeError.value) return
  page.value = 1
  filters.value = { ...form, search: form.search.trim() }
}
function clearFilters() {
  Object.assign(form, { search: '', entity: 'all', from: '', to: '' })
  applyFilters()
}

const entityLabels: Record<string, string> = {
  sale: 'Sale', import: 'Import', vehicle: 'Vehicle', reservation: 'Reservation', quotation: 'Quotation',
  customer: 'Customer', enquiry: 'Enquiry', handover: 'Handover', payment: 'Payment', refund: 'Refund',
  commission_payout: 'Commission payout',
}
const roleLabels: Record<string, string> = { admin: 'Admin', ceo: 'CEO', manager: 'MD/Manager', staff: 'Staff', representative: 'Representative' }
const entityLinks: Record<string, string> = {
  sale: '/sales/', vehicle: '/inventory/vehicles/', reservation: '/reservations/', quotation: '/quotations/',
  customer: '/customers/', enquiry: '/enquiries/',
}
function actionLabel(action: string) {
  const text = action.replaceAll('_', ' ').replaceAll('.', ' ').trim()
  return text.charAt(0).toUpperCase() + text.slice(1)
}
function recordLink(row: ActivityLogRow) {
  const base = entityLinks[row.entityType]
  return base ? `${base}${row.entityId}` : null
}
const timeFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: businessTimeZone })
</script>

<template>
  <main class="v1-page workspace-page reservation-page">
    <header class="workspace-hero">
      <p class="eyebrow">LEADERSHIP OVERSIGHT</p>
      <h1>Activity log</h1>
      <p class="workspace-description">Who did what across sales, imports, inventory and customers. Times use Sri Lanka time.</p>
    </header>
    <form class="activity-filters" @submit.prevent="applyFilters">
      <label>Search<input v-model="form.search" type="search" maxlength="64" placeholder="Action, person or record reference"></label>
      <label>Record type
        <select v-model="form.entity">
          <option value="all">All record types</option>
          <option v-for="type in activityEntityTypes" :key="type" :value="type">{{ entityLabels[type] }}</option>
        </select>
      </label>
      <label>From<input v-model="form.from" type="date"></label>
      <label>To<input v-model="form.to" type="date"></label>
      <div class="activity-filter-actions">
        <button type="submit" class="primary-button" :disabled="status === 'pending' || !!rangeError">Apply filters</button>
        <button type="button" class="inventory-secondary" :disabled="status === 'pending'" @click="clearFilters">Clear</button>
      </div>
      <p v-if="rangeError" class="quotation-validation" role="alert">{{ rangeError }}</p>
    </form>
    <p v-if="status === 'idle' || status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading activity…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>Activity could not be loaded</h2>
      <p role="alert">Check your session and permissions.</p>
      <p class="reservation-empty-actions"><button type="button" class="inventory-secondary" @click="refresh()">Try again</button></p>
    </div>
    <template v-else-if="data">
      <div v-if="!data.events.length" class="reservation-empty" role="status">
        <h2>No activity found</h2>
        <p>Try a different search, record type or date range.</p>
      </div>
      <div v-else class="activity-list">
        <article v-for="row in data.events" :key="row.id" class="activity-row">
          <div>
            <h2>{{ actionLabel(row.action) }}</h2>
            <time>{{ timeFormatter.format(row.occurredAt) }}</time>
          </div>
          <div>
            <span class="activity-label">{{ entityLabels[row.entityType] ?? actionLabel(row.entityType) }}</span>
            <NuxtLink v-if="recordLink(row)" :to="recordLink(row)!" class="reservation-link">{{ row.entityReference ?? 'Open record' }}</NuxtLink>
            <span v-else>{{ row.entityReference ?? 'Record' }}</span>
          </div>
          <div>
            <span class="activity-label">Actor</span>
            <span>{{ row.actorName }}</span>
          </div>
          <div>
            <span class="activity-label">Role</span>
            <span>{{ roleLabels[row.actorRole] ?? row.actorRole }}</span>
          </div>
          <p v-if="row.reason" class="activity-reason">{{ row.reason }}</p>
        </article>
      </div>
      <nav v-if="page > 1 || data.hasNextPage" class="inventory-pagination" aria-label="Activity pages">
        <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
        <span>Page {{ page }}</span>
        <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</button>
      </nav>
    </template>
  </main>
</template>

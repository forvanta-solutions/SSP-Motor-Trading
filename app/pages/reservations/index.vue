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
  <main class="mx-auto max-w-4xl space-y-5 px-4 py-10">
    <h1 class="text-2xl font-semibold">Reservations</h1>
    <form v-if="data && !error" class="flex flex-wrap items-end gap-3" @submit.prevent="applySearch">
      <UFormField label="Reservation, customer, or vehicle reference">
        <UInput v-model="searchInput" type="search" :maxlength="32" />
      </UFormField>
      <UButton type="submit" :disabled="status === 'pending'">Search</UButton>
      <UButton v-if="search" type="button" variant="ghost" :disabled="status === 'pending'" @click="clearSearch">Clear</UButton>
    </form>
    <UFormField v-if="data && !error" label="Filter by status">
      <USelect v-model="statusFilter" :items="statusOptions" :disabled="status === 'pending'" />
    </UFormField>
    <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading reservations…" />
    <div v-else-if="error" class="space-y-3">
      <p role="alert">Reservations could not be loaded. Check your session and permissions.</p>
      <UButton v-if="error.statusCode === 401" to="/sign-in">Sign in</UButton>
      <UButton v-else-if="error.statusCode !== 403" variant="outline" @click="refresh()">Try again</UButton>
    </div>
    <template v-else-if="data">
      <p v-if="!data.reservations.length" role="status">
        {{ search || statusFilter !== 'all' ? 'No reservations match your filters.' : 'No reservations on this page.' }}
      </p>
      <ul v-else class="divide-y divide-default">
        <li v-for="reservation in data.reservations" :key="reservation.id" class="flex flex-wrap justify-between gap-3 py-3">
          <div class="min-w-0 break-words">
            <p class="font-medium">
              <NuxtLink :to="`/reservations/${reservation.id}`" class="text-primary underline">{{ reservation.reference }}</NuxtLink>
              · <span class="capitalize">{{ reservation.status }}</span>
            </p>
            <p class="text-sm">{{ reservation.customerName }} · {{ reservation.customerReference }}</p>
            <NuxtLink :to="`/inventory/vehicles/${reservation.vehicleId}`" class="text-sm text-primary underline">
              {{ reservation.vehicleReference }}
            </NuxtLink>
          </div>
          <div class="space-y-1 text-sm">
            <p>Expiry {{ expiryFormatter.format(reservation.expiresAt) }} (Sri Lanka time)</p>
            <UBadge v-if="reservation.expiryReminder" color="warning" variant="subtle">Expires within 24 hours</UBadge>
          </div>
        </li>
      </ul>
      <nav v-if="page > 1 || data.hasNextPage" class="flex items-center gap-3" aria-label="Reservation pages">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</UButton>
      </nav>
    </template>
  </main>
</template>

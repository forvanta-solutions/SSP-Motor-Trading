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
  <main class="mx-auto max-w-4xl space-y-5 px-4 py-10">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold">Quotations</h1>
      <UButton v-if="data && !error" to="/quotations/new">New quotation</UButton>
    </div>
    <form v-if="data && !error" class="flex flex-wrap items-end gap-3" @submit.prevent="applySearch">
      <UFormField label="Quotation or customer reference">
        <UInput v-model="searchInput" type="search" :maxlength="32" />
      </UFormField>
      <UButton type="submit" :disabled="status === 'pending'">Search</UButton>
      <UButton v-if="search" type="button" variant="ghost" :disabled="status === 'pending'" @click="clearSearch">Clear</UButton>
    </form>
    <UFormField v-if="data && !error" label="Quotation type">
      <USelect v-model="type" :items="typeOptions" :disabled="status === 'pending'" />
    </UFormField>
    <UFormField v-if="data && !error" label="Quotation status">
      <USelect v-model="statusFilter" :items="statusOptions" :disabled="status === 'pending'" />
    </UFormField>
    <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading quotations…" />
    <div v-else-if="error" class="space-y-3">
      <p role="alert">Quotations could not be loaded. Check your session and permissions.</p>
      <UButton v-if="error.statusCode === 401" to="/sign-in">Sign in</UButton>
      <UButton v-else-if="error.statusCode !== 403" variant="outline" @click="refresh()">Try again</UButton>
    </div>
    <template v-else-if="data">
      <p v-if="!data.quotations.length" role="status">
        {{ search || type !== 'all' || statusFilter !== 'all' ? 'No quotations match your filters.' : 'No quotations on this page.' }}
      </p>
      <ul v-else class="divide-y divide-default">
        <li v-for="quotation in data.quotations" :key="quotation.id" class="flex flex-wrap justify-between gap-2 py-3">
          <div class="min-w-0 space-y-1">
            <p class="font-medium">
              <NuxtLink :to="`/quotations/${quotation.id}`" class="text-primary underline">{{ quotation.reference }}</NuxtLink>
              · <span class="capitalize">{{ quotation.type }}</span>
            </p>
            <p class="text-sm">
              {{ quotation.customerReference }} · Revision {{ quotation.revision }}
              · <span class="capitalize">{{ quotation.status }}</span>
            </p>
            <p v-if="quotation.vehicleReference" class="text-sm">{{ quotation.vehicleReference }}</p>
            <p v-else class="whitespace-pre-wrap break-words text-sm">{{ quotation.vehicleRequirements }}</p>
          </div>
          <p class="text-sm">Valid through {{ validityFormatter.format(quotation.expiresAt - 1) }} (Sri Lanka date)</p>
        </li>
      </ul>
      <nav v-if="page > 1 || data.hasNextPage" aria-label="Quotation pages" class="flex items-center gap-3">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</UButton>
      </nav>
    </template>
  </main>
</template>

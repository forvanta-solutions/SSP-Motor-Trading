<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Customers', robots: 'noindex, nofollow' })
const { data: session } = await useFetch('/api/auth/session', {
  key: 'account-layout-session', server: false,
})
const canRegister = computed(() => ['ceo', 'manager', 'staff'].includes(session.value?.role ?? ''))
const registrationOpen = ref(false)

const term = ref('')
const searchTerm = ref('')
const statusFilter = ref<'active' | 'archived' | 'all'>('active')
const statusOptions = [
  { label: 'Active customers', value: 'active' },
  { label: 'Archived customers', value: 'archived' },
  { label: 'All customers', value: 'all' },
]
const page = ref(1)
const { data: results, status, refresh } = await useFetch('/api/customers', {
  key: 'customer-list', query: { page, search: searchTerm, status: statusFilter }, server: false,
})

watch(statusFilter, () => { page.value = 1 }, { flush: 'sync' })

async function onRegistered(reference: string) {
  registrationOpen.value = false
  term.value = reference
  statusFilter.value = 'active'
  page.value = 1
  searchTerm.value = reference
  await refresh()
}

function applySearch() {
  page.value = 1
  searchTerm.value = term.value.trim()
}

function clearSearch() {
  term.value = ''
  applySearch()
}
</script>

<template>
  <main class="v1-page workspace-page">
    <header class="workspace-hero workspace-hero-row">
      <div>
        <p class="eyebrow">CUSTOMER CARE</p>
        <h1>Customer directory</h1>
        <p class="workspace-description">Customer details and enquiry history are restricted to authorized staff and leadership.</p>
      </div>
      <div v-if="canRegister" class="workspace-hero-actions">
        <button type="button" class="primary-button" @click="registrationOpen = true">Add customer</button>
      </div>
    </header>
    <UModal v-if="canRegister" v-model:open="registrationOpen" scrollable :dismissible="false" :close="false" title="Register customer" :ui="{ content: 'sm:max-w-xl' }">
      <template #body>
        <CustomerRegistrationForm v-if="registrationOpen" in-dialog @registered="onRegistered" @close="registrationOpen = false" />
      </template>
    </UModal>
    <form class="enquiry-toolbar is-two" @submit.prevent="applySearch">
      <label>Search
        <span class="inventory-search-row">
          <input v-model="term" type="search" autocomplete="off" maxlength="150" placeholder="Customer reference, name or full phone number">
          <button type="submit" class="inventory-secondary" :disabled="status === 'pending'">Search</button>
          <button v-if="searchTerm" type="button" class="inventory-text-button" :disabled="status === 'pending'" @click="clearSearch">Clear</button>
        </span>
      </label>
      <label>Status
        <select v-model="statusFilter" :disabled="status === 'pending'">
          <option v-for="option in statusOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </label>
    </form>
    <p v-if="status === 'pending' || status === 'idle'" class="public-state"><SspWheelLoader inline label="Loading customers…" /></p>
    <p v-else-if="status === 'error'" class="enquiry-error" role="alert">Customers could not be loaded. Check your session and permissions.</p>
    <template v-else-if="results">
      <p v-if="!results.customers.length" class="public-state" role="status">{{ searchTerm ? 'No customers found.' : 'No customers with this status on this page.' }}</p>
      <div v-else class="staff-record-list is-grid">
        <NuxtLink v-for="customer in results.customers" :key="customer.id" :to="`/customers/${customer.id}`" class="staff-record">
          <span class="enquiry-record-head"><strong>{{ customer.name }}</strong><b v-if="customer.archived">Archived</b></span>
          <small>{{ customer.reference }}</small>
        </NuxtLink>
      </div>
      <nav v-if="page > 1 || results.hasNextPage" class="inventory-pagination" aria-label="Customer result pages">
        <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
        <span>Page {{ page }}</span>
        <button type="button" class="inventory-secondary" :disabled="!results.hasNextPage || page >= 100_000" @click="page++">Next</button>
      </nav>
    </template>
  </main>
</template>

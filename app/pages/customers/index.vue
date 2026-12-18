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
  <main class="mx-auto max-w-3xl space-y-5 px-4 py-10">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <h1 class="text-2xl font-semibold">Customers</h1>
      <UModal v-if="canRegister" v-model:open="registrationOpen" scrollable :dismissible="false" :close="false" title="Register customer" :ui="{ content: 'sm:max-w-xl' }">
        <UButton>Register customer</UButton>
        <template #body>
          <CustomerRegistrationForm v-if="registrationOpen" in-dialog @registered="onRegistered" @close="registrationOpen = false" />
        </template>
      </UModal>
    </div>
    <form class="flex flex-wrap items-end gap-3" @submit.prevent="applySearch">
      <UFormField label="Customer reference, name, or full phone number">
        <UInput v-model="term" type="search" autocomplete="off" :maxlength="150" />
      </UFormField>
      <UButton type="submit" :disabled="status === 'pending'">Search</UButton>
      <UButton v-if="searchTerm" type="button" variant="ghost" :disabled="status === 'pending'" @click="clearSearch">Clear</UButton>
    </form>
    <UFormField label="Status">
      <USelect v-model="statusFilter" :items="statusOptions" :disabled="status === 'pending'" />
    </UFormField>
    <SspWheelLoader v-if="status === 'pending' || status === 'idle'" inline label="Loading customers…" />
    <p v-else-if="status === 'error'" role="alert">Customers could not be loaded. Check your session and permissions.</p>
    <template v-else-if="results">
      <p v-if="!results.customers.length" role="status">{{ searchTerm ? 'No customers match your search.' : 'No customers with this status on this page.' }}</p>
      <ul v-else class="divide-y divide-default">
        <li v-for="customer in results.customers" :key="customer.id" class="break-words py-3">
          <NuxtLink :to="`/customers/${customer.id}`" class="font-medium text-primary underline">{{ customer.name }}</NuxtLink>
          <span class="ml-2 text-sm">{{ customer.reference }}</span>
          <UBadge v-if="customer.archived" class="ml-2" color="neutral" variant="subtle">Archived</UBadge>
        </li>
      </ul>
      <nav v-if="page > 1 || results.hasNextPage" class="flex items-center gap-2" aria-label="Customer result pages">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton variant="outline" :disabled="!results.hasNextPage || page >= 100_000" @click="page++">Next</UButton>
      </nav>
    </template>
  </main>
</template>

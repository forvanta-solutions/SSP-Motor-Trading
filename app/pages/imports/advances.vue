<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Import payments', robots: 'noindex, nofollow' })

const { data: session } = await useFetch('/api/auth/session', {
  key: 'account-layout-session', server: false,
})
const isManager = computed(() => session.value?.role === 'manager')
const page = ref(1)
const searchInput = ref('')
const search = ref('')
const selectedReference = ref<string | null>(null)
const { data, status, execute } = await useFetch('/api/imports/payment-candidates', {
  key: 'import-payment-candidates', query: { page, search }, server: false, immediate: false,
})
watch(isManager, (value) => { if (value) void execute() }, { immediate: true })

function applySearch() {
  page.value = 1
  search.value = searchInput.value.trim()
}
</script>

<template>
  <main class="v1-page imports-page">
    <template v-if="isManager">
      <header class="imports-heading">
        <div>
          <p class="eyebrow">IMPORT OPERATIONS</p>
          <h2>Import payments</h2>
          <p>Select a customer-specific import to record or review payments.</p>
        </div>
      </header>
      <form class="import-toolbar is-search" @submit.prevent="applySearch">
        <label>Import reference
          <span class="inventory-search-row">
            <input v-model="searchInput" type="search" maxlength="32" placeholder="Search by import reference">
            <button type="submit" class="inventory-secondary">Search</button>
          </span>
        </label>
      </form>
      <p v-if="status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading imports…" /></p>
      <p v-else-if="status === 'error'" class="reservation-feedback is-error" role="alert">Import payments are unavailable. Check your session.</p>
      <template v-else-if="data">
        <div v-if="!data.imports.length" class="reservation-empty" role="status">
          <h2>No imports found</h2>
          <p>No customer-specific imports match.</p>
        </div>
        <div v-else class="reservation-table-wrap">
          <table class="reservation-table">
            <thead><tr><th scope="col">Reference</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              <tr v-for="item in data.imports" :key="item.id">
                <td><strong>{{ item.reference }}</strong></td>
                <td>
                  <span class="import-status" :class="`is-${item.cancelledAt ? 'cancelled' : item.status}`">{{ item.cancelledAt ? 'Cancelled' : item.status }}</span>
                </td>
                <td class="inventory-nowrap">
                  <button type="button" class="inventory-secondary" :aria-label="`Payments for ${item.reference}`" @click="selectedReference = item.reference">Payments</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <nav class="inventory-pagination" aria-label="Import payment pages">
          <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
          <span>Page {{ page }}</span>
          <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage" @click="page++">Next</button>
        </nav>
      </template>
    </template>
    <ImportPaymentWorkspace v-else />
    <UModal :open="selectedReference !== null" scrollable :dismissible="false" :close="false" :title="selectedReference ? `Payments for ${selectedReference}` : 'Import payments'" :ui="{ content: 'sm:max-w-3xl' }">
      <template #body>
        <ImportPaymentWorkspace v-if="selectedReference" :key="selectedReference" :initial-reference="selectedReference" embedded @close="selectedReference = null" />
      </template>
    </UModal>
  </main>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Handovers', robots: 'noindex, nofollow' })

const page = ref(1)
const searchInput = ref('')
const search = ref('')
const { data, status, error, refresh } = await useFetch('/api/handovers', {
  query: { page, search }, server: false,
})
function applySearch() {
  page.value = 1
  search.value = searchInput.value.trim()
}
</script>

<template>
  <main class="v1-page workspace-page reservation-page">
    <header class="workspace-hero">
      <p class="eyebrow">VEHICLE DELIVERY OPERATIONS</p>
      <h1>Handover directory</h1>
      <p class="workspace-description">Prepare delivery records, review required documents and finalize authorized handovers.</p>
    </header>
    <form class="reservation-toolbar is-search" @submit.prevent="applySearch">
      <label>Search
        <span class="inventory-search-row">
          <input v-model="searchInput" type="search" aria-label="Search handovers" placeholder="Sale, vehicle or customer">
          <button type="submit" class="inventory-secondary">Search</button>
        </span>
      </label>
      <span v-if="data">{{ data.handovers.length }} {{ data.handovers.length === 1 ? 'record' : 'records' }} on this page</span>
    </form>
    <p v-if="status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading handovers…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>Handovers could not be loaded</h2>
      <p class="reservation-empty-actions"><button type="button" class="inventory-secondary" @click="refresh()">Try again</button></p>
    </div>
    <div v-else-if="!data?.handovers.length" class="reservation-empty" role="status">
      <h2>No handovers found</h2>
      <p>Confirmed sale handovers will appear here.</p>
    </div>
    <div v-else class="reservation-table-wrap">
      <table class="reservation-table">
        <thead>
          <tr><th scope="col">Sale</th><th scope="col">Vehicle</th><th scope="col">Customer</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Actions</span></th></tr>
        </thead>
        <tbody>
          <tr v-for="handover in data.handovers" :key="handover.saleId">
            <td><strong>{{ handover.saleReference }}</strong></td>
            <td>{{ handover.vehicleMake }} {{ handover.vehicleModel }}<small>{{ handover.vehicleReference }}</small></td>
            <td>{{ handover.customerName }}</td>
            <td>
              <span class="reservation-status" :class="handover.completed ? 'is-finalized' : handover.handoverVersion ? 'is-preparing' : 'is-released'">
                {{ handover.completed ? 'Completed' : handover.handoverVersion ? 'Preparation started' : 'Ready for preparation' }}
              </span>
            </td>
            <td class="inventory-nowrap"><NuxtLink :to="`/handovers/${handover.saleId}`" class="inventory-secondary">Open handover</NuxtLink></td>
          </tr>
        </tbody>
      </table>
    </div>
    <nav v-if="data && (page > 1 || data.hasNextPage)" class="inventory-pagination" aria-label="Handover pages">
      <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
      <span>Page {{ page }}</span>
      <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage" @click="page++">Next</button>
    </nav>
  </main>
</template>

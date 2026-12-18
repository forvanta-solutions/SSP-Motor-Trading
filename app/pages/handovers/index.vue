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
  <main class="mx-auto max-w-4xl space-y-5 px-4 py-10">
    <h1 class="text-2xl font-semibold">Handovers</h1>
    <form class="flex flex-wrap gap-2" @submit.prevent="applySearch">
      <UInput v-model="searchInput" aria-label="Search handovers" placeholder="Sale, vehicle or customer" />
      <UButton type="submit">Search</UButton>
    </form>
    <SspWheelLoader v-if="status === 'pending'" inline label="Loading handovers…" />
    <p v-else-if="error" role="alert">Handovers could not be loaded. <UButton variant="link" @click="refresh()">Retry</UButton></p>
    <p v-else-if="!data?.handovers.length" role="status">No matching handovers.</p>
    <ul v-else class="space-y-3">
      <li v-for="handover in data.handovers" :key="handover.saleId">
        <UCard>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p class="font-medium">{{ handover.saleReference }} · {{ handover.vehicleReference }}</p>
              <p class="text-sm">{{ handover.vehicleMake }} {{ handover.vehicleModel }} · {{ handover.customerName }}</p>
              <p class="text-sm">{{ handover.completed ? 'Completed' : handover.handoverVersion ? 'Preparation started' : 'Ready for preparation' }}</p>
            </div>
            <UButton :to="`/handovers/${handover.saleId}`" variant="outline">Open handover</UButton>
          </div>
        </UCard>
      </li>
    </ul>
    <div v-if="data" class="flex gap-2">
      <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
      <UButton variant="outline" :disabled="!data.hasNextPage" @click="page++">Next</UButton>
    </div>
  </main>
</template>

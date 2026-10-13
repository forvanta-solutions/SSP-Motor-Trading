<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Vehicle inventory', robots: 'noindex, nofollow' })

const page = ref(1)
const { data, status } = await useFetch('/api/inventory/vehicles', {
  key: 'operational-vehicle-list',
  query: { page },
  server: false,
})
</script>

<template>
  <main class="mx-auto max-w-5xl space-y-6 px-4 py-10">
    <h1 class="text-2xl font-semibold">Vehicle inventory</h1>
    <p v-if="status === 'pending' || status === 'idle'" role="status">Loading vehicles…</p>
    <p v-else-if="status === 'error'" role="alert">Vehicle inventory is unavailable. Check your session and permissions.</p>
    <template v-else-if="data">
      <div v-if="data.vehicles.length" class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead>
            <tr class="border-b border-default">
              <th scope="col" class="p-3">Reference</th>
              <th scope="col" class="p-3">Vehicle</th>
              <th scope="col" class="p-3">Branch</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr v-for="vehicle in data.vehicles" :key="vehicle.id">
              <td class="whitespace-nowrap p-3">{{ vehicle.reference }}</td>
              <td class="p-3">{{ vehicle.make }} {{ vehicle.model }} {{ vehicle.grade }}</td>
              <td class="p-3">{{ vehicle.branch }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else>No vehicles on this page.</p>
      <nav aria-label="Vehicle inventory pages" class="flex items-center gap-3">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</UButton>
      </nav>
    </template>
  </main>
</template>

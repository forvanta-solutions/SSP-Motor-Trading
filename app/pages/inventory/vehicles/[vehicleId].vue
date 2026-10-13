<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Vehicle details', robots: 'noindex, nofollow' })

const route = useRoute()
const { data: vehicle, status, error } = await useAsyncData('operational-vehicle-details', () =>
  $fetch(`/api/inventory/vehicles/${encodeURIComponent(String(route.params.vehicleId))}`), {
  server: false,
  watch: [() => route.params.vehicleId],
})
</script>

<template>
  <main class="mx-auto max-w-2xl space-y-4 px-4 py-10">
    <NuxtLink to="/inventory/vehicles" class="text-primary underline">Back to inventory</NuxtLink>
    <UCard>
      <template #header>
        <h1 class="text-xl font-semibold">Vehicle details</h1>
      </template>
      <p v-if="status === 'pending' || status === 'idle'" role="status">Loading vehicle…</p>
      <p v-else-if="error" role="alert">
        {{ error.statusCode === 404 ? 'Vehicle not found.' : 'Vehicle details are unavailable. Check your session and permissions.' }}
      </p>
      <dl v-else-if="vehicle" class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3">
        <dt>Reference</dt>
        <dd class="break-all">{{ vehicle.reference }}</dd>
        <dt>Make</dt>
        <dd class="break-all">{{ vehicle.make }}</dd>
        <dt>Model</dt>
        <dd class="break-all">{{ vehicle.model }}</dd>
        <dt>Grade</dt>
        <dd class="break-all">{{ vehicle.grade ?? 'Not recorded' }}</dd>
        <dt>Chassis</dt>
        <dd class="break-all">{{ vehicle.chassis ?? 'Not recorded' }}</dd>
        <dt>Registration</dt>
        <dd class="break-all">{{ vehicle.registration ?? 'Not recorded' }}</dd>
        <dt>Branch</dt>
        <dd class="break-all">{{ vehicle.branch }}</dd>
      </dl>
    </UCard>
  </main>
</template>

<script setup lang="ts">
import { formatLkrForDisplay } from '../../shared/money/lkr'
import { businessTimeZone } from '../../shared/time/colombo'

const props = defineProps<{ vehicleId: string, version: number }>()
const page = ref(1)
const endpoint = computed(() => `/api/inventory/vehicles/${encodeURIComponent(props.vehicleId)}/approved-price` as const)
const { data, status, refresh } = await useFetch(endpoint, { query: { page }, server: false })
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: businessTimeZone,
})

watch(() => props.version, () => {
  if (page.value === 1) void refresh()
  else page.value = 1
})
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Approved price history</h2>
    </template>
    <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading price history…" />
    <p v-else-if="status === 'error'" role="alert">Could not load price history.</p>
    <template v-else-if="data">
      <p v-if="!data.prices.length">No approved prices on this page.</p>
      <ul v-else class="divide-y divide-default">
        <li v-for="price in data.prices" :key="price.id" class="space-y-1 py-3">
          <p class="font-medium">LKR {{ formatLkrForDisplay(price.amountMinor) }}</p>
          <p class="text-sm">{{ price.approverName }} · {{ dateFormatter.format(price.approvedAt) }}</p>
          <p class="whitespace-pre-wrap break-words">{{ price.reason }}</p>
        </li>
      </ul>
      <nav v-if="page > 1 || data.hasNextPage" aria-label="Price history pages" class="mt-3 flex gap-2">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</UButton>
      </nav>
    </template>
  </UCard>
</template>

<script setup lang="ts">
import { formatLkrMinorUnits } from '../../shared/money/lkr'

const props = defineProps<{ saleId: string }>()
const { data, status, refresh } = await useFetch(
  () => `/api/sales/${props.saleId}/commission` as const,
  { server: false },
)
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">Representative commission</h2></template>
    <p v-if="status === 'pending'" role="status">Loading commission…</p>
    <p v-else-if="status === 'error'" role="alert">
      Commission could not be loaded. <UButton variant="link" @click="refresh()">Retry</UButton>
    </p>
    <div v-else-if="data" class="space-y-1">
      <p>{{ data.representativeName }} · Policy version {{ data.policyVersion }}</p>
      <p class="font-medium">LKR {{ formatLkrMinorUnits(data.amountMinor) }}</p>
      <p class="capitalize">{{ data.status.replaceAll('_', ' ') }}</p>
    </div>
  </UCard>
</template>

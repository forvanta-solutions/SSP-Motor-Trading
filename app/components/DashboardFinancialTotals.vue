<script setup lang="ts">
import { formatLkrForDisplay } from '../../shared/money/lkr'

type FinancialTotals = {
  verifiedReceiptsMinor: string
  outstandingMinor: string
  creditMinor: string
  overdueMinor: string
  unsettledSales: number
  overdueSales: number
}

const { data, status, refresh } = await useFetch<FinancialTotals>('/api/dashboard/financial', {
  key: 'authorized-dashboard-financial-totals', server: false,
})
</script>

<template>
  <section class="space-y-4" aria-label="Financial settlement summary">
    <h2 class="text-xl font-semibold">Verified settlement before handover</h2>
    <SspWheelLoader v-if="status === 'pending'" inline label="Loading financial totals…" />
    <div v-else-if="status === 'error'" role="alert" class="space-y-3">
      <p>Financial totals unavailable. Reload before relying on these figures.</p>
      <UButton variant="outline" @click="refresh()">Retry</UButton>
    </div>
    <div v-else-if="data" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <UCard><p class="text-sm text-muted">Net verified receipts</p><p class="mt-2 font-semibold">LKR {{ formatLkrForDisplay(BigInt(data.verifiedReceiptsMinor)) }}</p></UCard>
      <UCard><p class="text-sm text-muted">Outstanding balance</p><p class="mt-2 font-semibold">LKR {{ formatLkrForDisplay(BigInt(data.outstandingMinor)) }}</p></UCard>
      <UCard><p class="text-sm text-muted">Excess credit</p><p class="mt-2 font-semibold">LKR {{ formatLkrForDisplay(BigInt(data.creditMinor)) }}</p></UCard>
      <UCard><p class="text-sm text-muted">Sales with outstanding balance</p><p class="mt-2 text-3xl font-semibold">{{ data.unsettledSales }}</p></UCard>
      <UCard><p class="text-sm text-muted">Overdue balance</p><p class="mt-2 font-semibold">LKR {{ formatLkrForDisplay(BigInt(data.overdueMinor)) }}</p></UCard>
      <UCard><p class="text-sm text-muted">Overdue sales</p><p class="mt-2 text-3xl font-semibold">{{ data.overdueSales }}</p></UCard>
    </div>
    <p class="text-sm text-muted">Confirmed sales awaiting handover, including cancellation-pending obligations. Refunds and monetary corrections affect these totals.</p>
    <p class="text-sm text-muted">Overdue begins after the final-balance due date recorded from the signed sale agreement. Older agreements without a recorded date remain in outstanding totals.</p>
  </section>
</template>

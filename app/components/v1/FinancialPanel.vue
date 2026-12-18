<script setup lang="ts">
import { formatLkrForDisplay } from '../../../shared/money/lkr'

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
const lkr = (minor: string) => `LKR ${formatLkrForDisplay(BigInt(minor))}`
</script>

<template>
  <section class="role-panel role-financial-panel" aria-label="Financial settlement summary">
    <div class="role-panel-heading">
      <div>
        <p class="role-eyebrow">FINANCIAL OVERSIGHT</p>
        <h3>Settlement before handover</h3>
        <span>Verified money on confirmed sales</span>
      </div>
      <NuxtLink to="/sales">Open sales <b aria-hidden="true">→</b></NuxtLink>
    </div>
    <div v-if="status === 'pending'" class="role-empty-inline" role="status"><SspWheelLoader inline label="Loading financial totals…" /></div>
    <div v-else-if="status === 'error'" class="role-empty-inline" role="alert">
      <strong>Financial totals unavailable</strong>
      <span>Reload before relying on these figures. <button type="button" class="role-inline-retry" @click="refresh()">Retry</button></span>
    </div>
    <template v-else-if="data">
      <ul class="role-money-list">
        <li><span>Net verified receipts</span><strong>{{ lkr(data.verifiedReceiptsMinor) }}</strong></li>
        <li><span>Outstanding balance</span><strong>{{ lkr(data.outstandingMinor) }}</strong><small>{{ data.unsettledSales }} {{ data.unsettledSales === 1 ? 'sale' : 'sales' }}</small></li>
        <li class="is-alert"><span>Overdue balance</span><strong>{{ lkr(data.overdueMinor) }}</strong><small>{{ data.overdueSales }} {{ data.overdueSales === 1 ? 'sale' : 'sales' }}</small></li>
        <li><span>Excess credit</span><strong>{{ lkr(data.creditMinor) }}</strong></li>
      </ul>
      <p class="role-panel-note">Includes cancellation-pending obligations. Overdue begins after the final-balance due date from the signed agreement; older agreements without a date stay in outstanding.</p>
    </template>
  </section>
</template>

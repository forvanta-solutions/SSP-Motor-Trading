<script setup lang="ts">
import { dashboardPeriodOptions } from '../../../shared/validation/dashboard-period'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'CEO dashboard | SSP Motor Trading', robots: 'noindex, nofollow' })

type CeoDashboard = {
  activeReservations: number
  activeCustomerImports: number
  confirmedSales: number
  pendingPaymentVerifications: number
  completedHandovers: number
  confirmationComparison: { currentPeriod: number, previousPeriod: number }
}

const period = ref('30')
const { data, status, refresh } = await useFetch<CeoDashboard>('/api/dashboard/ceo', {
  key: 'ceo-business-dashboard', query: { days: period }, server: false,
})

const cards = computed(() => data.value ? [
  { label: 'Active reservations', value: data.value.activeReservations, to: '/reservations' },
  { label: 'Active customer imports', value: data.value.activeCustomerImports, to: '/imports' },
  { label: 'Confirmed sales', value: data.value.confirmedSales, to: '/sales' },
  { label: 'Pending payment verifications', value: data.value.pendingPaymentVerifications, to: '' },
  { label: 'Completed handovers', value: data.value.completedHandovers, to: '/handovers' },
] : [])
</script>

<template>
  <UContainer class="space-y-8 py-6">
    <div class="space-y-2">
      <h1 class="text-3xl font-semibold">CEO dashboard</h1>
      <p class="text-sm text-muted">Current business activity and verification workload.</p>
    </div>
    <UFormField label="Comparison period" class="max-w-44">
      <USelect v-model="period" :items="dashboardPeriodOptions" />
    </UFormField>
    <p v-if="status === 'pending'" role="status">Loading business summary…</p>
    <div v-else-if="status === 'error'" role="alert" class="space-y-3">
      <p>Business summary unavailable. Check your session and try again.</p>
      <UButton variant="outline" @click="refresh()">Retry</UButton>
    </div>
    <template v-else-if="data">
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <UCard v-for="card in cards" :key="card.label">
          <p class="text-sm text-muted">{{ card.label }}</p>
          <p class="mt-2 text-3xl font-semibold">{{ card.value }}</p>
          <UButton v-if="card.to" :to="card.to" variant="link" class="mt-3 px-0">Open records</UButton>
        </UCard>
      </div>
      <DashboardPeriodComparison
        heading="Sale confirmations" :period-days="Number(period)"
        :current="data.confirmationComparison.currentPeriod"
        :previous="data.confirmationComparison.previousPeriod" />
      <DashboardFinancialTotals />
    </template>
  </UContainer>
</template>

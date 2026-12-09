<script setup lang="ts">
import { dashboardPeriodOptions } from '../../../shared/validation/dashboard-period'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Manager dashboard | SSP Motor Trading', robots: 'noindex, nofollow' })

type ManagerDashboard = {
  activeReservations: number
  openEnquiries: number
  confirmedSales: number
  pendingSalePayments: number
  handoversAwaitingReview: number
  enquiryComparison: { currentPeriod: number, previousPeriod: number }
}

const period = ref('30')
const { data, status, refresh } = await useFetch<ManagerDashboard>('/api/dashboard/manager', {
  key: 'manager-operations-dashboard', query: { days: period }, server: false,
})

const cards = computed(() => data.value ? [
  { label: 'Active reservations', value: data.value.activeReservations, to: '/reservations' },
  { label: 'Open enquiries', value: data.value.openEnquiries, to: '/enquiries' },
  { label: 'Confirmed sales', value: data.value.confirmedSales, to: '/sales' },
  { label: 'Pending sale payment records', value: data.value.pendingSalePayments, to: '' },
  { label: 'Handovers awaiting review', value: data.value.handoversAwaitingReview, to: '/handovers' },
] : [])
</script>

<template>
  <UContainer class="space-y-8 py-6">
    <div class="space-y-2">
      <h1 class="text-3xl font-semibold">Manager dashboard</h1>
      <p class="text-sm text-muted">Operational work and current sale activity.</p>
    </div>
    <UFormField label="Comparison period" class="max-w-44">
      <USelect v-model="period" :items="dashboardPeriodOptions" />
    </UFormField>
    <p v-if="status === 'pending'" role="status">Loading Manager summary…</p>
    <div v-else-if="status === 'error'" role="alert" class="space-y-3">
      <p>Manager summary unavailable. Check your session and try again.</p>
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
        heading="Enquiries received" :period-days="Number(period)"
        :current="data.enquiryComparison.currentPeriod"
        :previous="data.enquiryComparison.previousPeriod" />
      <DashboardFinancialTotals />
    </template>
  </UContainer>
</template>

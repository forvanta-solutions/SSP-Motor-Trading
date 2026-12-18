<script setup lang="ts">
import { dashboardPeriodOptions } from '../../../shared/validation/dashboard-period'

definePageMeta({ layout: 'account', roles: ['manager'] })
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

const attentionCards = computed(() => data.value ? [
  { label: 'Pending sale payment records', value: data.value.pendingSalePayments, to: '' },
  { label: 'Handovers awaiting review', value: data.value.handoversAwaitingReview, to: '/handovers' },
] : [])
const activityCards = computed(() => data.value ? [
  { label: 'Active reservations', value: data.value.activeReservations, to: '/reservations' },
  { label: 'Open enquiries', value: data.value.openEnquiries, to: '/enquiries' },
  { label: 'Confirmed sales', value: data.value.confirmedSales, to: '/sales' },
] : [])
</script>

<template>
  <UContainer class="max-w-screen-2xl space-y-9 py-6 sm:py-9">
    <div class="text-sm text-muted">Overview <span class="px-2">/</span> Manager dashboard</div>
    <div class="flex flex-wrap items-end justify-between gap-5">
      <div class="space-y-2">
        <h1 class="text-3xl font-semibold tracking-tight sm:text-4xl">Manager dashboard</h1>
        <p class="text-muted">Operational work and current sale activity.</p>
      </div>
      <div class="flex w-full flex-wrap items-end gap-3 sm:w-auto">
        <UButton to="/imports/advances" variant="outline">Import payments</UButton>
        <UFormField label="Comparison period" class="w-full sm:w-44">
          <USelect v-model="period" :items="dashboardPeriodOptions" class="w-full" />
        </UFormField>
      </div>
    </div>
    <SspWheelLoader v-if="status === 'pending'" inline label="Loading Manager summary…" />
    <div v-else-if="status === 'error'" role="alert" class="space-y-3">
      <p>Manager summary unavailable. Check your session and try again.</p>
      <UButton variant="outline" @click="refresh()">Retry</UButton>
    </div>
    <template v-else-if="data">
      <section class="space-y-4" aria-labelledby="manager-attention">
        <h2 id="manager-attention" class="text-xl font-semibold">Needs attention</h2>
        <div class="grid gap-4 md:grid-cols-2">
          <UCard v-for="card in attentionCards" :key="card.label" class="border-primary/40 bg-primary/5">
            <p class="font-semibold">{{ card.label }}</p>
            <p class="mt-2 text-3xl font-semibold tabular-nums text-primary">{{ card.value }}</p>
            <UButton v-if="card.to" :to="card.to" variant="link" class="mt-2 px-0">Open records</UButton>
          </UCard>
        </div>
      </section>
      <section class="space-y-4" aria-labelledby="manager-activity">
        <h2 id="manager-activity" class="text-xl font-semibold">Business activity</h2>
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <UCard v-for="card in activityCards" :key="card.label">
            <p class="text-sm text-muted">{{ card.label }}</p>
            <p class="mt-2 text-3xl font-semibold tabular-nums text-primary">{{ card.value }}</p>
            <UButton :to="card.to" variant="link" class="mt-2 px-0">Open records</UButton>
          </UCard>
        </div>
      </section>
      <DashboardPeriodComparison
        heading="Enquiries received" :period-days="Number(period)"
        :current="data.enquiryComparison.currentPeriod"
        :previous="data.enquiryComparison.previousPeriod" />
      <DashboardFinancialTotals />
    </template>
  </UContainer>
</template>

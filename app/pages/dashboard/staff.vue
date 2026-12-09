<script setup lang="ts">
import { dashboardPeriodOptions } from '../../../shared/validation/dashboard-period'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Staff dashboard | SSP Motor Trading', robots: 'noindex, nofollow' })

type StaffDashboard = {
  openEnquiries: number
  appointmentRequestsWithoutDecision: number
  activeReservations: number
  activeImports: number
  handoverCases: number
  enquiryComparison: { currentPeriod: number, previousPeriod: number }
}

const period = ref('30')
const { data, status, refresh } = await useFetch<StaffDashboard>('/api/dashboard/staff', {
  key: 'staff-operations-dashboard', query: { days: period }, server: false,
})

const cards = computed(() => data.value ? [
  { label: 'Open enquiries', value: data.value.openEnquiries, to: '/enquiries' },
  { label: 'Appointment requests without a decision', value: data.value.appointmentRequestsWithoutDecision, to: '/enquiries' },
  { label: 'Active reservations', value: data.value.activeReservations, to: '/reservations' },
  { label: 'Active import workflows', value: data.value.activeImports, to: '/imports' },
  { label: 'Handover cases', value: data.value.handoverCases, to: '/handovers' },
] : [])
</script>

<template>
  <UContainer class="space-y-8 py-6">
    <div class="space-y-2">
      <h1 class="text-3xl font-semibold">Staff dashboard</h1>
      <p class="text-sm text-muted">Current operational work. Financial values are not shown.</p>
    </div>
    <UFormField label="Comparison period" class="max-w-44">
      <USelect v-model="period" :items="dashboardPeriodOptions" />
    </UFormField>
    <p v-if="status === 'pending'" role="status">Loading Staff summary…</p>
    <div v-else-if="status === 'error'" role="alert" class="space-y-3">
      <p>Staff summary unavailable. Check your session and try again.</p>
      <UButton variant="outline" @click="refresh()">Retry</UButton>
    </div>
    <template v-else-if="data">
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <UCard v-for="card in cards" :key="card.label">
          <p class="text-sm text-muted">{{ card.label }}</p>
          <p class="mt-2 text-3xl font-semibold">{{ card.value }}</p>
          <UButton :to="card.to" variant="link" class="mt-3 px-0">Open records</UButton>
        </UCard>
      </div>
      <DashboardPeriodComparison
        heading="Enquiries received" :period-days="Number(period)"
        :current="data.enquiryComparison.currentPeriod"
        :previous="data.enquiryComparison.previousPeriod" />
    </template>
  </UContainer>
</template>

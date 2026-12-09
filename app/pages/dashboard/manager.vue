<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Manager dashboard | SSP Motor Trading', robots: 'noindex, nofollow' })

type ManagerDashboard = {
  activeReservations: number
  openEnquiries: number
  confirmedSales: number
  pendingSalePayments: number
  handoversAwaitingReview: number
  enquiryComparison: { last30Days: number, previous30Days: number }
}

const { data, status, refresh } = await useFetch<ManagerDashboard>('/api/dashboard/manager', {
  key: 'manager-operations-dashboard', server: false,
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
      <UCard>
        <template #header><h2 class="font-semibold">Enquiries received</h2></template>
        <div class="grid gap-4 sm:grid-cols-2">
          <p>Last 30 days: <strong>{{ data.enquiryComparison.last30Days }}</strong></p>
          <p>Previous 30 days: <strong>{{ data.enquiryComparison.previous30Days }}</strong></p>
        </div>
      </UCard>
      <DashboardFinancialTotals />
    </template>
  </UContainer>
</template>

<script setup lang="ts">
import { dashboardPeriodOptions } from '../../../shared/validation/dashboard-period'

definePageMeta({ layout: 'account', roles: ['ceo'] })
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

const activityCards = computed(() => data.value ? [
  { label: 'Active reservations', value: data.value.activeReservations, to: '/reservations' },
  { label: 'Confirmed sales', value: data.value.confirmedSales, to: '/sales' },
  { label: 'Completed handovers', value: data.value.completedHandovers, to: '/handovers' },
] : [])
</script>

<template>
  <UContainer class="max-w-screen-2xl space-y-9 py-6 sm:py-9">
    <div class="text-sm text-muted">Overview <span class="px-2">/</span> CEO dashboard</div>
    <div class="flex flex-wrap items-end justify-between gap-5">
      <div class="space-y-2">
        <h1 class="text-3xl font-semibold tracking-tight text-highlighted sm:text-4xl">CEO dashboard</h1>
        <p class="text-muted">Business activity and verification workload.</p>
      </div>
      <UFormField label="Comparison period" class="w-full sm:w-44">
        <USelect v-model="period" :items="dashboardPeriodOptions" class="w-full" />
      </UFormField>
    </div>
    <div v-if="status === 'pending'" role="status" class="space-y-4" aria-label="Loading business summary">
      <USkeleton class="h-28 w-full" />
      <USkeleton class="h-28 w-full" />
    </div>
    <div v-else-if="status === 'error'" role="alert" class="rounded-xl border border-default bg-elevated p-5">
      <p>Business summary unavailable. Check your session and try again.</p>
      <UButton variant="outline" class="mt-3" @click="refresh()">Retry</UButton>
    </div>
    <template v-else-if="data">
      <section class="space-y-4" aria-labelledby="ceo-attention">
        <h2 id="ceo-attention" class="text-xl font-semibold text-highlighted">Needs attention</h2>
        <div class="grid gap-4 md:grid-cols-2">
          <UCard class="border-primary/40 bg-primary/5">
            <div class="flex items-center justify-between gap-4">
              <div>
                <p class="font-semibold text-highlighted">Pending payment verifications</p>
                <p class="mt-1 text-sm text-muted">Payments awaiting an authorized decision</p>
              </div>
              <p class="text-3xl font-semibold tabular-nums text-primary">{{ data.pendingPaymentVerifications }}</p>
            </div>
          </UCard>
          <UCard>
            <div class="flex items-center justify-between gap-4">
              <div>
                <p class="font-semibold text-highlighted">Active customer imports</p>
                <UButton to="/imports" variant="link" class="mt-1 px-0">Open imports</UButton>
              </div>
              <p class="text-3xl font-semibold tabular-nums text-primary">{{ data.activeCustomerImports }}</p>
            </div>
          </UCard>
        </div>
      </section>
      <section class="space-y-4" aria-labelledby="ceo-activity">
        <h2 id="ceo-activity" class="text-xl font-semibold text-highlighted">Business activity</h2>
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <UCard v-for="card in activityCards" :key="card.label">
            <p class="text-sm text-muted">{{ card.label }}</p>
            <p class="mt-2 text-3xl font-semibold tabular-nums text-primary">{{ card.value }}</p>
            <UButton :to="card.to" variant="link" class="mt-2 px-0">Open records</UButton>
          </UCard>
        </div>
      </section>
      <DashboardPeriodComparison
        heading="Sale confirmations" :period-days="Number(period)"
        :current="data.confirmationComparison.currentPeriod"
        :previous="data.confirmationComparison.previousPeriod" />
      <DashboardFinancialTotals />
    </template>
  </UContainer>
</template>

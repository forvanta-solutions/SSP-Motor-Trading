<script setup lang="ts">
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

const links = [
  { title: 'Sales', description: 'Review confirmed transactions', to: '/sales', icon: 'tag' },
  { title: 'Handovers', description: 'Review vehicle deliveries', to: '/handovers', icon: 'handover' },
  { title: 'Commission Policy', description: 'Manage commission rules', to: '/commissions/policies', icon: 'chart' },
  { title: 'Quotations', description: 'Review issued quotations', to: '/quotations', icon: 'document' },
  { title: 'Imports', description: 'Manage vehicle imports', to: '/imports', icon: 'box' },
  { title: 'Import Payments', description: 'Review import advances and balances', to: '/imports/advances', icon: 'payment' },
  { title: 'Inventory', description: 'Review vehicle stock', to: '/inventory/vehicles', icon: 'car' },
  { title: 'Reservations', description: 'Review vehicle reservations', to: '/reservations', icon: 'calendar' },
  { title: 'Enquiries', description: 'Review requests and schedules', to: '/enquiries', icon: 'chat' },
  { title: 'Customers', description: 'Authorized customer directory', to: '/customers', icon: 'people' },
  { title: 'Leaderboard', description: 'Representative commission ranking', to: '/commissions/leaderboard', icon: 'chart' },
]
</script>

<template>
  <main class="v1-page role-dashboard" aria-labelledby="role-dashboard-title">
    <V1DashboardIntro v-model:period="period" eyebrow="EXECUTIVE WORKSPACE" title="Executive Dashboard" subtitle="Business performance, financial oversight and strategic operations." chip="CEO account" />
    <div v-if="status === 'pending'" class="role-dashboard-skeleton" role="status"><SspWheelLoader inline label="Loading live dashboard data…" /></div>
    <div v-else-if="status === 'error'" class="role-dashboard-error" role="alert">
      <div><strong>Dashboard data could not be loaded</strong><span>Check your session and try again.</span></div>
      <button type="button" @click="refresh()">Retry</button>
    </div>
    <template v-else-if="data">
      <div class="role-kpi-grid role-kpi-grid-four">
        <V1Kpi label="Confirmed Sales" :value="data.confirmedSales" detail="Recorded transactions" icon="tag" accent />
        <V1Kpi label="Pending Verifications" :value="data.pendingPaymentVerifications" detail="Payments awaiting an authorized decision" icon="shield" />
        <V1Kpi label="Active Reservations" :value="data.activeReservations" detail="Vehicle holds in progress" icon="calendar" />
        <V1Kpi label="Completed Handovers" :value="data.completedHandovers" detail="Finalized deliveries" icon="handover" />
      </div>
      <section class="role-action-required">
        <div><p class="role-eyebrow">PRIORITY QUEUE</p><h3>Action Required</h3><span>Current workflow counts</span></div>
        <div>
          <NuxtLink to="/sales"><span>Payments awaiting verification</span><strong>{{ data.pendingPaymentVerifications }}</strong><b aria-hidden="true">→</b></NuxtLink>
          <NuxtLink to="/imports"><span>Active customer imports</span><strong>{{ data.activeCustomerImports }}</strong><b aria-hidden="true">→</b></NuxtLink>
        </div>
      </section>
      <div class="role-analytics-grid">
        <V1Comparison eyebrow="SALES ANALYTICS" heading="Sale Confirmations" :period-days="Number(period)" :current="data.confirmationComparison.currentPeriod" :previous="data.confirmationComparison.previousPeriod" to="/sales" link-label="View sales" />
        <V1FinancialPanel />
        <V1RecentActivity />
      </div>
      <V1QuickLinks :links="links" />
    </template>
  </main>
</template>

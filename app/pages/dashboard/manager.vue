<script setup lang="ts">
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

const links = [
  { title: 'Sales', description: 'Create sales and manage payments', to: '/sales', icon: 'tag' },
  { title: 'Import Payments', description: 'Record and review import payments', to: '/imports/advances', icon: 'payment' },
  { title: 'Handovers', description: 'Review and finalize deliveries', to: '/handovers', icon: 'handover' },
  { title: 'Inventory', description: 'Review available vehicle stock', to: '/inventory/vehicles', icon: 'car' },
  { title: 'Quotations', description: 'Manage customer quotations', to: '/quotations', icon: 'document' },
  { title: 'Reservations', description: 'Review vehicle reservations', to: '/reservations', icon: 'calendar' },
  { title: 'Enquiries', description: 'Review requests and schedules', to: '/enquiries', icon: 'chat' },
  { title: 'Customers', description: 'Authorized customer directory', to: '/customers', icon: 'people' },
  { title: 'Leaderboard', description: 'Representative commission ranking', to: '/commissions/leaderboard', icon: 'chart' },
]
</script>

<template>
  <main class="v1-page role-dashboard" aria-labelledby="role-dashboard-title">
    <V1DashboardIntro v-model:period="period" eyebrow="MD / MANAGER WORKSPACE" title="Management Dashboard" subtitle="Review sales, approvals and the operational work moving through your team." chip="MD / Manager account" />
    <div v-if="status === 'pending'" class="role-dashboard-skeleton" role="status"><SspWheelLoader inline label="Loading live dashboard data…" /></div>
    <div v-else-if="status === 'error'" class="role-dashboard-error" role="alert">
      <div><strong>Dashboard data could not be loaded</strong><span>Check your session and try again.</span></div>
      <button type="button" @click="refresh()">Retry</button>
    </div>
    <template v-else-if="data">
      <div class="role-kpi-grid role-kpi-grid-four">
        <V1Kpi label="Confirmed Sales" :value="data.confirmedSales" detail="Recorded transactions" icon="tag" accent />
        <V1Kpi label="Pending MD Reviews" :value="data.handoversAwaitingReview" detail="Awaiting your handover review" icon="shield" />
        <V1Kpi label="Active Reservations" :value="data.activeReservations" detail="Vehicle holds in progress" icon="calendar" />
        <V1Kpi label="Open Enquiries" :value="data.openEnquiries" detail="New or contacted" icon="chat" />
      </div>
      <section class="role-action-required">
        <div><p class="role-eyebrow">PRIORITY QUEUE</p><h3>Action Required</h3><span>Current workflow counts</span></div>
        <div>
          <NuxtLink to="/handovers"><span>Handovers awaiting MD review</span><strong>{{ data.handoversAwaitingReview }}</strong><b aria-hidden="true">→</b></NuxtLink>
          <NuxtLink to="/sales"><span>Pending sale payment records</span><strong>{{ data.pendingSalePayments }}</strong><b aria-hidden="true">→</b></NuxtLink>
        </div>
      </section>
      <div class="role-analytics-grid">
        <V1Comparison eyebrow="CUSTOMER DEMAND" heading="Enquiries Received" :period-days="Number(period)" :current="data.enquiryComparison.currentPeriod" :previous="data.enquiryComparison.previousPeriod" to="/enquiries" link-label="Open enquiries" />
        <V1FinancialPanel />
        <V1RecentActivity />
      </div>
      <V1QuickLinks :links="links" />
    </template>
  </main>
</template>

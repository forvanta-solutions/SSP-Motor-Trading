<script setup lang="ts">
definePageMeta({ layout: 'account', roles: ['staff'] })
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

const links = [
  { title: 'Inventory', description: 'Manage vehicles in stock', to: '/inventory/vehicles', icon: 'car' },
  { title: 'Reservations', description: 'Manage vehicle holds', to: '/reservations', icon: 'calendar' },
  { title: 'Handovers', description: 'Prepare confirmed sales for delivery', to: '/handovers', icon: 'handover' },
  { title: 'Imports', description: 'Manage import records', to: '/imports', icon: 'box' },
  { title: 'Quotations', description: 'Create and manage quotations', to: '/quotations', icon: 'document' },
  { title: 'Enquiries', description: 'Review enquiries and appointments', to: '/enquiries', icon: 'chat' },
  { title: 'Customers', description: 'Manage customer directory', to: '/customers', icon: 'people' },
]
</script>

<template>
  <main class="v1-page role-dashboard" aria-labelledby="role-dashboard-title">
    <V1DashboardIntro v-model:period="period" eyebrow="STAFF WORKSPACE" title="Operations Dashboard" subtitle="Sales, handovers, inventory and customer operations at a glance." chip="Staff account" />
    <div v-if="status === 'pending'" class="role-dashboard-skeleton" role="status"><SspWheelLoader inline label="Loading live dashboard data…" /></div>
    <div v-else-if="status === 'error'" class="role-dashboard-error" role="alert">
      <div><strong>Dashboard data could not be loaded</strong><span>Check your session and try again.</span></div>
      <button type="button" @click="refresh()">Retry</button>
    </div>
    <template v-else-if="data">
      <div class="role-kpi-grid role-kpi-grid-four">
        <V1Kpi label="Open Enquiries" :value="data.openEnquiries" detail="New or contacted" icon="chat" accent />
        <V1Kpi label="Active Reservations" :value="data.activeReservations" detail="Vehicle holds in progress" icon="calendar" />
        <V1Kpi label="Active Imports" :value="data.activeImports" detail="Import workflows in progress" icon="box" />
        <V1Kpi label="Handovers" :value="data.handoverCases" detail="Handover cases in progress" icon="handover" />
      </div>
      <section class="role-action-required">
        <div><p class="role-eyebrow">PRIORITY QUEUE</p><h3>Action Required</h3><span>Current workflow counts</span></div>
        <div>
          <NuxtLink to="/enquiries"><span>Appointment requests without a decision</span><strong>{{ data.appointmentRequestsWithoutDecision }}</strong><b aria-hidden="true">→</b></NuxtLink>
          <NuxtLink to="/enquiries"><span>Open enquiries</span><strong>{{ data.openEnquiries }}</strong><b aria-hidden="true">→</b></NuxtLink>
        </div>
      </section>
      <div class="role-analytics-grid is-two">
        <V1Comparison eyebrow="CUSTOMER DEMAND" heading="Enquiries Received" :period-days="Number(period)" :current="data.enquiryComparison.currentPeriod" :previous="data.enquiryComparison.previousPeriod" to="/enquiries" link-label="Open enquiries" />
        <V1RecentActivity />
      </div>
      <V1QuickLinks :links="links" />
    </template>
  </main>
</template>

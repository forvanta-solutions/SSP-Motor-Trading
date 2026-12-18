<script setup lang="ts">
definePageMeta({ layout: 'account', roles: ['admin'] })
useSeoMeta({ title: 'Technical dashboard | SSP Motor Trading', robots: 'noindex, nofollow' })

type AdminDashboard = {
  activeAccounts: number
  disabledAccounts: number
  pendingInvitations: number
  activeSessions: number
  activationComparison: { currentPeriod: number, previousPeriod: number }
}

const period = ref('30')
const { data, status, refresh } = await useFetch<AdminDashboard>('/api/dashboard/admin', {
  key: 'admin-technical-dashboard', query: { days: period }, server: false,
})

const links = [
  { title: 'Users', description: 'Manage internal account access', to: '/account/accounts', icon: 'people' },
  { title: 'Invitations', description: 'Invite a new internal account', to: '/account/invite', icon: 'document' },
  { title: 'Email Delivery', description: 'Check invitation and reset emails', to: '/account/email-delivery', icon: 'chat' },
  { title: 'Recovery Codes', description: 'Manage your sign-in recovery codes', to: '/account/recovery-codes', icon: 'shield' },
]
</script>

<template>
  <main class="v1-page role-dashboard" aria-labelledby="role-dashboard-title">
    <V1DashboardIntro v-model:period="period" eyebrow="ADMINISTRATION WORKSPACE" title="Administration Dashboard" subtitle="Monitor account access and recent administrative activity." chip="Admin account" />
    <div v-if="status === 'pending'" class="role-dashboard-skeleton" role="status"><SspWheelLoader inline label="Loading live dashboard data…" /></div>
    <div v-else-if="status === 'error'" class="role-dashboard-error" role="alert">
      <div><strong>Dashboard data could not be loaded</strong><span>Check your session and try again.</span></div>
      <button type="button" @click="refresh()">Retry</button>
    </div>
    <template v-else-if="data">
      <div class="role-kpi-grid role-kpi-grid-four">
        <V1Kpi label="Active accounts" :value="data.activeAccounts" detail="Currently enabled" icon="people" accent />
        <V1Kpi label="Disabled accounts" :value="data.disabledAccounts" detail="Access disabled" icon="people" />
        <V1Kpi label="Pending invitations" :value="data.pendingInvitations" detail="Not yet activated" icon="document" />
        <V1Kpi label="Active sessions" :value="data.activeSessions" detail="Signed in right now" icon="shield" />
      </div>
      <V1Comparison eyebrow="ACCOUNT ACCESS" heading="Account Activations" :period-days="Number(period)" :current="data.activationComparison.currentPeriod" :previous="data.activationComparison.previousPeriod" to="/account/accounts" link-label="Manage accounts" />
      <V1QuickLinks :links="links" />
    </template>
  </main>
</template>

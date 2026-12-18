<script setup lang="ts">
import { formatLkrForDisplay } from '../../../shared/money/lkr'

definePageMeta({ layout: 'account', roles: ['representative'] })
useSeoMeta({ title: 'Representative dashboard | SSP Motor Trading', robots: 'noindex, nofollow' })

type RepresentativeDashboard = {
  assignedSales: number
  completedHandovers: number
  correctedEarnedCommissionMinor: string
  leaderboardRank: number | null
  handoverComparison: { currentPeriod: number, previousPeriod: number }
}

const period = ref('30')
const { data, status, refresh } = await useFetch<RepresentativeDashboard>('/api/dashboard/representative', {
  key: 'representative-own-dashboard', query: { days: period }, server: false,
})

const links = [
  { title: 'My Commissions', description: 'Review your eligible entries and payouts', to: '/commissions/mine', icon: 'payment' },
  { title: 'Leaderboard', description: 'See where you rank this period', to: '/commissions/leaderboard', icon: 'chart' },
]
</script>

<template>
  <main class="v1-page role-dashboard" aria-labelledby="role-dashboard-title">
    <V1DashboardIntro v-model:period="period" eyebrow="REPRESENTATIVE WORKSPACE" title="Representative Dashboard" subtitle="Track your assigned sales and commission entries in one place." chip="Private representative account" />
    <div v-if="status === 'pending'" class="role-dashboard-skeleton" role="status"><SspWheelLoader inline label="Loading live dashboard data…" /></div>
    <div v-else-if="status === 'error'" class="role-dashboard-error" role="alert">
      <div><strong>Dashboard data could not be loaded</strong><span>Check your session and try again.</span></div>
      <button type="button" @click="refresh()">Retry</button>
    </div>
    <template v-else-if="data">
      <div class="role-kpi-grid role-kpi-grid-four">
        <V1Kpi label="Assigned Sales" :value="data.assignedSales" detail="Assigned to your profile" icon="tag" accent />
        <V1Kpi label="Completed Handovers" :value="data.completedHandovers" detail="Finalized deliveries" icon="handover" />
        <V1Kpi label="Earned Commission" :value="`LKR ${formatLkrForDisplay(BigInt(data.correctedEarnedCommissionMinor))}`" detail="After corrections" icon="payment" />
        <V1Kpi label="Leaderboard Rank" :value="data.leaderboardRank ?? '—'" detail="Among representatives" icon="chart" />
      </div>
      <V1Comparison eyebrow="DELIVERY OPERATIONS" heading="Completed Handovers" :period-days="Number(period)" :current="data.handoverComparison.currentPeriod" :previous="data.handoverComparison.previousPeriod" to="/commissions/mine" link-label="My commissions" />
      <V1QuickLinks :links="links" />
    </template>
  </main>
</template>

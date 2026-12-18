<script setup lang="ts">
import { formatLkrForDisplay } from '../../../shared/money/lkr'
import { dashboardPeriodOptions } from '../../../shared/validation/dashboard-period'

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
</script>

<template>
  <UContainer class="max-w-screen-2xl space-y-9 py-6 sm:py-9">
    <div class="text-sm text-muted">Overview <span class="px-2">/</span> My dashboard</div>
    <div class="flex flex-wrap items-end justify-between gap-5">
      <div class="space-y-2">
        <h1 class="text-3xl font-semibold tracking-tight sm:text-4xl">My dashboard</h1>
        <p class="text-muted">Your assigned sales and earned commission.</p>
      </div>
      <UFormField label="Comparison period" class="w-full sm:w-44">
        <USelect v-model="period" :items="dashboardPeriodOptions" class="w-full" />
      </UFormField>
    </div>
    <SspWheelLoader v-if="status === 'pending'" inline label="Loading your summary…" />
    <div v-else-if="status === 'error'" role="alert" class="space-y-3">
      <p>Your summary is unavailable. Check your session and try again.</p>
      <UButton variant="outline" @click="refresh()">Retry</UButton>
    </div>
    <template v-else-if="data">
      <section class="space-y-4" aria-labelledby="representative-summary">
        <h2 id="representative-summary" class="text-xl font-semibold">My activity</h2>
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <UCard><p class="text-sm text-muted">Assigned sales</p><p class="mt-2 text-3xl font-semibold tabular-nums text-primary">{{ data.assignedSales }}</p></UCard>
          <UCard><p class="text-sm text-muted">Completed handovers</p><p class="mt-2 text-3xl font-semibold tabular-nums text-primary">{{ data.completedHandovers }}</p></UCard>
          <UCard>
            <p class="text-sm text-muted">Corrected earned commission</p>
            <p class="mt-2 text-2xl font-semibold tabular-nums text-primary">LKR {{ formatLkrForDisplay(BigInt(data.correctedEarnedCommissionMinor)) }}</p>
          </UCard>
          <UCard><p class="text-sm text-muted">Leaderboard rank</p><p class="mt-2 text-3xl font-semibold tabular-nums text-primary">{{ data.leaderboardRank ?? '—' }}</p></UCard>
        </div>
      </section>
      <DashboardPeriodComparison
        heading="Completed handovers" :period-days="Number(period)"
        :current="data.handoverComparison.currentPeriod"
        :previous="data.handoverComparison.previousPeriod" />
      <div class="flex flex-wrap gap-3">
        <UButton to="/commissions/mine" variant="outline">My commissions</UButton>
        <UButton to="/commissions/leaderboard" variant="outline">Leaderboard</UButton>
      </div>
    </template>
  </UContainer>
</template>

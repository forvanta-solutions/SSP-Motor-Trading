<script setup lang="ts">
import { formatLkrMinorUnits } from '../../../shared/money/lkr'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Representative dashboard | SSP Motor Trading', robots: 'noindex, nofollow' })

type RepresentativeDashboard = {
  assignedSales: number
  completedHandovers: number
  correctedEarnedCommissionMinor: string
  leaderboardRank: number | null
  handoverComparison: { last30Days: number, previous30Days: number }
}

const { data, status, refresh } = await useFetch<RepresentativeDashboard>('/api/dashboard/representative', {
  key: 'representative-own-dashboard', server: false,
})
</script>

<template>
  <UContainer class="space-y-8 py-6">
    <div class="space-y-2">
      <h1 class="text-3xl font-semibold">My dashboard</h1>
      <p class="text-sm text-muted">Your assigned sales and earned commission.</p>
    </div>
    <p v-if="status === 'pending'" role="status">Loading your summary…</p>
    <div v-else-if="status === 'error'" role="alert" class="space-y-3">
      <p>Your summary is unavailable. Check your session and try again.</p>
      <UButton variant="outline" @click="refresh()">Retry</UButton>
    </div>
    <template v-else-if="data">
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <UCard><p class="text-sm text-muted">Assigned sales</p><p class="mt-2 text-3xl font-semibold">{{ data.assignedSales }}</p></UCard>
        <UCard><p class="text-sm text-muted">Completed handovers</p><p class="mt-2 text-3xl font-semibold">{{ data.completedHandovers }}</p></UCard>
        <UCard>
          <p class="text-sm text-muted">Corrected earned commission</p>
          <p class="mt-2 text-2xl font-semibold">LKR {{ formatLkrMinorUnits(BigInt(data.correctedEarnedCommissionMinor)) }}</p>
        </UCard>
        <UCard><p class="text-sm text-muted">Leaderboard rank</p><p class="mt-2 text-3xl font-semibold">{{ data.leaderboardRank ?? '—' }}</p></UCard>
      </div>
      <UCard>
        <template #header><h2 class="font-semibold">Completed handovers</h2></template>
        <div class="grid gap-4 sm:grid-cols-2">
          <p>Last 30 days: <strong>{{ data.handoverComparison.last30Days }}</strong></p>
          <p>Previous 30 days: <strong>{{ data.handoverComparison.previous30Days }}</strong></p>
        </div>
      </UCard>
      <div class="flex flex-wrap gap-3">
        <UButton to="/commissions/mine" variant="outline">My commissions</UButton>
        <UButton to="/commissions/leaderboard" variant="outline">Leaderboard</UButton>
      </div>
    </template>
  </UContainer>
</template>

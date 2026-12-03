<script setup lang="ts">
import { formatLkrMinorUnits } from '../../../shared/money/lkr'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Representative leaderboard', robots: 'noindex, nofollow' })
const page = ref(1)
const { data, status, refresh } = await useFetch('/api/commissions/leaderboard', {
  query: { page }, server: false,
})
</script>

<template>
  <UContainer class="space-y-5 py-6">
    <div>
      <h1 class="text-2xl font-semibold">Representative leaderboard</h1>
      <p class="text-sm text-muted">All-time earned commission after CEO-authorized corrections.</p>
    </div>
    <p v-if="status === 'pending'" role="status">Loading leaderboard…</p>
    <p v-else-if="status === 'error'" role="alert">
      Leaderboard could not be loaded. <UButton variant="link" @click="refresh()">Retry</UButton>
    </p>
    <UCard v-else-if="data">
      <p v-if="!data.leaders.length" role="status">No earned commissions on this page.</p>
      <ol v-else class="divide-y divide-default">
        <li v-for="leader in data.leaders" :key="leader.rank" class="flex flex-wrap justify-between gap-2 py-3">
          <span>{{ leader.rank }}. {{ leader.name }}</span>
          <span>LKR {{ formatLkrMinorUnits(BigInt(leader.amountMinor)) }}</span>
        </li>
      </ol>
      <div class="mt-4 flex gap-2">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <UButton variant="outline" :disabled="!data.hasNextPage" @click="page++">Next</UButton>
      </div>
    </UCard>
  </UContainer>
</template>

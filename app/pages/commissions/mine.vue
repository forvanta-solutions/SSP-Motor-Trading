<script setup lang="ts">
import { formatLkrForDisplay } from '../../../shared/money/lkr'

definePageMeta({ layout: 'account' })
const page = ref(1)
const { data, status, refresh } = await useFetch('/api/commissions/mine', {
  query: { page }, server: false,
})
</script>

<template>
  <UContainer class="space-y-5 py-6">
    <div>
      <h1 class="text-2xl font-semibold">My commissions</h1>
      <p class="text-sm text-muted">Only sales currently assigned to you appear here.</p>
    </div>
    <SspWheelLoader v-if="status === 'pending'" inline label="Loading commissions…" />
    <p v-else-if="status === 'error'" role="alert">
      Commissions could not be loaded. <UButton variant="link" @click="refresh()">Retry</UButton>
    </p>
    <UCard v-else-if="data">
      <p v-if="!data.commissions.length" role="status">No assigned commissions on this page.</p>
      <div
        v-for="commission in data.commissions" :key="commission.saleReference"
        class="space-y-1 border-b border-default py-3 last:border-0">
        <p class="font-medium">{{ commission.saleReference }} · {{ commission.vehicle }}</p>
        <p>Policy version {{ commission.policyVersion }} · LKR {{ formatLkrForDisplay(commission.amountMinor) }}</p>
        <p class="capitalize">{{ commission.status.replaceAll('_', ' ') }}</p>
        <p v-if="commission.payoutStatus" class="capitalize">Payout: {{ commission.payoutStatus }}</p>
        <p v-if="commission.recoveryAmountMinor > 0">CEO-authorized recovery: LKR {{ formatLkrForDisplay(commission.recoveryAmountMinor) }}</p>
        <p v-if="commission.recoveryAmountMinor > 0">Verified repayments: LKR {{ formatLkrForDisplay(commission.repaidMinor) }}</p>
        <p v-if="commission.recoveryAmountMinor > 0">Remaining recovery: LKR {{ formatLkrForDisplay(commission.recoveryAmountMinor - commission.repaidMinor) }}</p>
      </div>
      <div class="mt-4 flex gap-2">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <UButton variant="outline" :disabled="!data.hasNextPage" @click="page++">Next</UButton>
      </div>
    </UCard>
  </UContainer>
</template>

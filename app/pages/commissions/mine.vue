<script setup lang="ts">
import { formatLkrForDisplay } from '../../../shared/money/lkr'

definePageMeta({ layout: 'account' })
const page = ref(1)
const { data, status, refresh } = await useFetch('/api/commissions/mine', {
  query: { page }, server: false,
})
</script>

<template>
  <main class="v1-page workspace-page reservation-page">
    <header class="workspace-hero">
      <p class="eyebrow">REPRESENTATIVE · COMMISSIONS</p>
      <h1>My commissions</h1>
      <p class="workspace-description">Only sales currently assigned to you appear here.</p>
    </header>
    <p v-if="status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading commissions…" /></p>
    <div v-else-if="status === 'error'" class="reservation-empty">
      <h2>Commissions could not be loaded</h2>
      <p class="reservation-empty-actions"><button type="button" class="inventory-secondary" @click="refresh()">Try again</button></p>
    </div>
    <template v-else-if="data">
      <div v-if="!data.commissions.length" class="reservation-empty" role="status">
        <h2>No commissions yet</h2>
        <p>No assigned commissions on this page.</p>
      </div>
      <div v-else class="reservation-table-wrap">
        <table class="reservation-table commission-ledger-table">
          <thead>
            <tr><th scope="col">Sale</th><th scope="col">Policy</th><th scope="col">Commission</th><th scope="col">Status / payout</th><th scope="col">Recovery</th></tr>
          </thead>
          <tbody>
            <tr v-for="commission in data.commissions" :key="commission.saleReference">
              <td><strong>{{ commission.saleReference }}</strong><small>{{ commission.vehicle }}</small></td>
              <td>Version {{ commission.policyVersion }}</td>
              <td><strong>LKR {{ formatLkrForDisplay(commission.amountMinor) }}</strong></td>
              <td>
                <span class="reservation-status" :class="`is-${commission.status}`">{{ commission.status.replaceAll('_', ' ') }}</span>
                <small v-if="commission.payoutStatus" class="capitalize">Payout: {{ commission.payoutStatus }}</small>
              </td>
              <td>
                <template v-if="commission.recoveryAmountMinor > 0">
                  LKR {{ formatLkrForDisplay(commission.recoveryAmountMinor) }}
                  <small>Verified repayments LKR {{ formatLkrForDisplay(commission.repaidMinor) }}</small>
                  <small>Remaining LKR {{ formatLkrForDisplay(commission.recoveryAmountMinor - commission.repaidMinor) }}</small>
                </template>
                <span v-else class="sale-muted">None</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <nav v-if="page > 1 || data.hasNextPage" class="inventory-pagination" aria-label="Commission pages">
        <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
        <span>Page {{ page }}</span>
        <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage" @click="page++">Next</button>
      </nav>
    </template>
  </main>
</template>

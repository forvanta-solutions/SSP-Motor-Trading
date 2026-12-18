<script setup lang="ts">
import { formatLkrForDisplay } from '../../../shared/money/lkr'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Representative leaderboard', robots: 'noindex, nofollow' })
const page = ref(1)
const { data, status, refresh } = await useFetch('/api/commissions/leaderboard', {
  query: { page }, server: false,
})
</script>

<template>
  <main class="v1-page workspace-page reservation-page">
    <header class="workspace-hero">
      <p class="eyebrow">LEADERSHIP · COMMISSIONS</p>
      <h1>Representative leaderboard</h1>
      <p class="workspace-description">All-time earned commission after CEO-authorized corrections.</p>
    </header>
    <p v-if="status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading leaderboard…" /></p>
    <div v-else-if="status === 'error'" class="reservation-empty">
      <h2>Leaderboard could not be loaded</h2>
      <p class="reservation-empty-actions"><button type="button" class="inventory-secondary" @click="refresh()">Try again</button></p>
    </div>
    <section v-else-if="data" class="commission-leaderboard-panel" aria-labelledby="leaderboard-heading">
      <p class="eyebrow">EARNED COMMISSION</p>
      <h2 id="leaderboard-heading">Representative leaderboard</h2>
      <p v-if="!data.leaders.length" class="import-subtle" role="status">No earned commissions on this page.</p>
      <div v-else class="reservation-table-wrap">
        <table class="reservation-table">
          <thead><tr><th scope="col">Rank</th><th scope="col">Representative</th><th scope="col">Earned commission</th></tr></thead>
          <tbody>
            <tr v-for="leader in data.leaders" :key="leader.rank">
              <td><span class="leaderboard-rank" :class="{ 'is-top': leader.rank <= 3 }">{{ leader.rank }}</span></td>
              <td><strong>{{ leader.name }}</strong></td>
              <td>LKR {{ formatLkrForDisplay(BigInt(leader.amountMinor)) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <nav v-if="page > 1 || data.hasNextPage" class="inventory-pagination" aria-label="Leaderboard pages">
        <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
        <span>Page {{ page }}</span>
        <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage" @click="page++">Next</button>
      </nav>
    </section>
  </main>
</template>

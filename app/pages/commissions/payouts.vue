<script setup lang="ts">
import { formatLkrForDisplay } from '../../../shared/money/lkr'
import { businessTimeZone } from '../../../shared/time/colombo'
import type { CommissionPayoutLedgerPage } from '../../../shared/validation/commission-payout-ledger'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Commission payouts', robots: 'noindex, nofollow' })

const page = ref(1)
const searchInput = ref('')
const search = ref('')
const statusFilter = ref<'all' | 'unpaid' | 'pending' | 'verified'>('all')
const statusTabs: { label: string, value: typeof statusFilter.value }[] = [
  { label: 'All', value: 'all' },
  { label: 'Not paid', value: 'unpaid' },
  { label: 'Payout awaiting verification', value: 'pending' },
  { label: 'Paid', value: 'verified' },
]
watch(statusFilter, () => { page.value = 1 }, { flush: 'sync' })

const { data, status, error, refresh } = await useFetch<CommissionPayoutLedgerPage>('/api/commissions/payouts', {
  query: { page, search, status: statusFilter },
  server: false,
})

function applySearch() {
  page.value = 1
  search.value = searchInput.value.trim()
}

function clearSearch() {
  searchInput.value = ''
  applySearch()
}

const statusLabels = { unpaid: 'Not paid', pending: 'Awaiting verification', verified: 'Paid' } as const
const methodLabels = { cash: 'Cash', bank_transfer: 'Bank transfer', cheque: 'Cheque' } as const
const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: businessTimeZone })
</script>

<template>
  <main class="v1-page workspace-page reservation-page">
    <header class="workspace-hero">
      <p class="eyebrow">LEADERSHIP · COMMISSIONS</p>
      <h1>Commission payout ledger</h1>
      <p class="workspace-description">Approved commissions and their payout state. Open the sale to record or verify a payout.</p>
    </header>
    <p class="import-limitation">Payout actions record manual payment details only. They do not transfer money.</p>
    <section v-if="data" class="inventory-stats payment-stats" aria-label="Payout summary">
      <div><span>Ledger entries</span><strong>{{ data.summary.entries }}</strong></div>
      <div><span>Paid entries</span><strong>{{ data.summary.paidEntries }}</strong></div>
      <div><span>Total paid</span><strong>LKR {{ formatLkrForDisplay(data.summary.paidMinor) }}</strong></div>
      <div><span>Approved, not yet paid</span><strong>LKR {{ formatLkrForDisplay(data.summary.unpaidMinor) }}</strong></div>
    </section>
    <div class="quotation-status-tabs" role="group" aria-label="Filter payout status">
      <button v-for="tab in statusTabs" :key="tab.value" type="button" :class="{ 'is-active': statusFilter === tab.value }" :aria-pressed="statusFilter === tab.value" :disabled="status === 'pending'" @click="statusFilter = tab.value">
        {{ tab.label }}
      </button>
    </div>
    <form class="reservation-toolbar is-search" @submit.prevent="applySearch">
      <label>Search ledger
        <span class="inventory-search-row">
          <input v-model="searchInput" type="search" maxlength="64" placeholder="Sale, payout, vehicle or representative">
          <button type="submit" class="inventory-secondary" :disabled="status === 'pending'">Search</button>
          <button v-if="search" type="button" class="inventory-text-button" :disabled="status === 'pending'" @click="clearSearch">Clear</button>
        </span>
      </label>
    </form>
    <p v-if="status === 'idle' || status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading payout ledger…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>The payout ledger could not be loaded</h2>
      <p role="alert">Check your session and permissions.</p>
      <p class="reservation-empty-actions">
        <NuxtLink v-if="error.statusCode === 401" class="primary-button" to="/sign-in">Sign in</NuxtLink>
        <button v-else-if="error.statusCode !== 403" type="button" class="inventory-secondary" @click="refresh()">Try again</button>
      </p>
    </div>
    <template v-else-if="data">
      <div v-if="!data.entries.length" class="reservation-empty" role="status">
        <h2>No commission entries match</h2>
        <p>Commissions appear here once the CEO approves a payout on a sale.</p>
      </div>
      <div v-else class="reservation-table-wrap">
        <table class="reservation-table commission-ledger-table">
          <thead>
            <tr><th scope="col">Sale</th><th scope="col">Representative</th><th scope="col">Sale price</th><th scope="col">Commission</th><th scope="col">Payout</th><th scope="col">Status</th></tr>
          </thead>
          <tbody>
            <tr v-for="entry in data.entries" :key="entry.saleId" tabindex="0" @click="navigateTo(`/sales/${entry.saleId}`)" @keydown.enter="navigateTo(`/sales/${entry.saleId}`)">
              <td><NuxtLink :to="`/sales/${entry.saleId}`" class="reservation-link" @click.stop><strong>{{ entry.saleReference }}</strong></NuxtLink><small>{{ entry.vehicle }}</small></td>
              <td>{{ entry.representativeName }}<small>Approved {{ dateFormatter.format(entry.approvedAt) }}</small></td>
              <td class="inventory-nowrap">LKR {{ formatLkrForDisplay(entry.sellingPriceMinor) }}</td>
              <td class="inventory-nowrap"><strong>LKR {{ formatLkrForDisplay(entry.approvedAmountMinor) }}</strong></td>
              <td>
                <template v-if="entry.payoutReference">{{ entry.payoutReference }}<small>{{ entry.payoutMethod ? methodLabels[entry.payoutMethod] : '' }}<template v-if="entry.paidAt"> · {{ dateFormatter.format(entry.paidAt) }}</template></small></template>
                <span v-else class="sale-muted">None recorded</span>
              </td>
              <td><span class="reservation-status" :class="entry.payoutStatus === 'verified' ? 'is-confirmed' : entry.payoutStatus === 'pending' ? 'is-pending' : 'is-released'">{{ statusLabels[entry.payoutStatus] }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <nav v-if="page > 1 || data.hasNextPage" class="inventory-pagination" aria-label="Ledger pages">
        <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
        <span>Page {{ page }}</span>
        <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</button>
      </nav>
    </template>
  </main>
</template>

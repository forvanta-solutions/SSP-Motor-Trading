<script setup lang="ts">
import { businessTimeZone } from '../../../shared/time/colombo'
import { formatLkrForDisplay } from '../../../shared/money/lkr'
import type { PaymentInboxPage } from '../../../shared/validation/payment-inbox'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Payments', robots: 'noindex, nofollow' })

const page = ref(1)
const searchInput = ref('')
const search = ref('')
const statusFilter = ref<'all' | 'pending' | 'verified' | 'rejected'>('pending')
const statusTabs: { label: string, value: typeof statusFilter.value }[] = [
  { label: 'Awaiting verification', value: 'pending' },
  { label: 'Verified', value: 'verified' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'All', value: 'all' },
]
watch(statusFilter, () => { page.value = 1 }, { flush: 'sync' })

const { data, status, error, refresh } = await useFetch<PaymentInboxPage>('/api/payments', {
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

const stageLabels = { down_payment: 'Down payment', final_balance: 'Final balance' } as const
const methodLabels = { cash: 'Cash', bank_transfer: 'Bank transfer', cheque: 'Cheque' } as const
const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: businessTimeZone })
</script>

<template>
  <main class="v1-page workspace-page reservation-page">
    <header class="workspace-hero">
      <p class="eyebrow">SALE PAYMENTS</p>
      <h1>Payments</h1>
      <p class="workspace-description">Every payment recorded against a sale. Open the sale to verify or reject a payment.</p>
    </header>
    <section v-if="data" class="inventory-stats payment-stats" aria-label="Payment summary">
      <div><span>Awaiting verification</span><strong>{{ data.summary.pending }}</strong></div>
      <div><span>Amount awaiting verification</span><strong>LKR {{ formatLkrForDisplay(data.summary.pendingAmountMinor) }}</strong></div>
      <div><span>Verified</span><strong>{{ data.summary.verified }}</strong></div>
      <div><span>Rejected</span><strong>{{ data.summary.rejected }}</strong></div>
    </section>
    <div class="quotation-status-tabs" role="group" aria-label="Filter payment status">
      <button v-for="tab in statusTabs" :key="tab.value" type="button" :class="{ 'is-active': statusFilter === tab.value }" :aria-pressed="statusFilter === tab.value" :disabled="status === 'pending'" @click="statusFilter = tab.value">
        {{ tab.label }}
      </button>
    </div>
    <form class="reservation-toolbar is-search" @submit.prevent="applySearch">
      <label>Search
        <span class="inventory-search-row">
          <input v-model="searchInput" type="search" maxlength="32" placeholder="Payment, sale, customer or vehicle reference">
          <button type="submit" class="inventory-secondary" :disabled="status === 'pending'">Search</button>
          <button v-if="search" type="button" class="inventory-text-button" :disabled="status === 'pending'" @click="clearSearch">Clear</button>
        </span>
      </label>
    </form>
    <p v-if="status === 'idle' || status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading payments…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>Payments could not be loaded</h2>
      <p role="alert">Check your session and permissions.</p>
      <p class="reservation-empty-actions">
        <NuxtLink v-if="error.statusCode === 401" class="primary-button" to="/sign-in">Sign in</NuxtLink>
        <button v-else-if="error.statusCode !== 403" type="button" class="inventory-secondary" @click="refresh()">Try again</button>
      </p>
    </div>
    <template v-else-if="data">
      <div v-if="!data.payments.length" class="reservation-empty" role="status">
        <h2>No payments found</h2>
        <p>{{ search ? 'No payments match that reference.' : statusFilter === 'pending' ? 'Nothing is waiting for verification.' : 'Payments recorded on sales will appear here.' }}</p>
      </div>
      <div v-else class="reservation-table-wrap">
        <table class="reservation-table">
          <thead>
            <tr><th scope="col">Payment</th><th scope="col">Sale</th><th scope="col">Customer</th><th scope="col">Stage</th><th scope="col">Method</th><th scope="col">Amount</th><th scope="col">Paid</th><th scope="col">Status</th></tr>
          </thead>
          <tbody>
            <tr v-for="payment in data.payments" :key="payment.id" tabindex="0" @click="navigateTo(`/sales/${payment.saleId}`)" @keydown.enter="navigateTo(`/sales/${payment.saleId}`)">
              <td><strong>{{ payment.reference }}</strong><small v-if="payment.receiptReference">Receipt {{ payment.receiptReference }}</small></td>
              <td><NuxtLink :to="`/sales/${payment.saleId}`" class="reservation-link" @click.stop>{{ payment.saleReference }}</NuxtLink><small>{{ payment.vehicleReference }}</small></td>
              <td>{{ payment.customerName }}<small>{{ payment.payer === 'finance_company' ? `Paid by ${payment.payerName}` : payment.customerReference }}</small></td>
              <td>{{ stageLabels[payment.stage] }}</td>
              <td>{{ methodLabels[payment.method] }}</td>
              <td class="inventory-nowrap"><strong>LKR {{ formatLkrForDisplay(payment.amountMinor) }}</strong></td>
              <td class="inventory-nowrap">{{ dateFormatter.format(payment.paidAt) }}</td>
              <td><span class="reservation-status" :class="payment.status === 'verified' ? 'is-confirmed' : `is-${payment.status}`">{{ payment.status === 'pending' ? 'Awaiting verification' : payment.status }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <nav v-if="page > 1 || data.hasNextPage" class="inventory-pagination" aria-label="Payment pages">
        <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
        <span>Page {{ page }}</span>
        <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</button>
      </nav>
    </template>
  </main>
</template>

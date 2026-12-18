<script setup lang="ts">
import { businessTimeZone } from '../../../shared/time/colombo'
import type { BillOfLadingQueuePage, BillOfLadingQueueRow, BillOfLadingQueueStatus } from '../../../shared/validation/bill-of-lading-queue'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Bill of Lading approvals', robots: 'noindex, nofollow' })

const page = ref(1)
const statusFilter = ref<'all' | BillOfLadingQueueStatus>('awaiting')
const statusTabs: { label: string, value: typeof statusFilter.value }[] = [
  { label: 'Awaiting decision', value: 'awaiting' },
  { label: 'Approved', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'On hold or cancelled', value: 'on_hold' },
  { label: 'All', value: 'all' },
]
watch(statusFilter, () => { page.value = 1 }, { flush: 'sync' })

const { data, status, error, refresh } = await useFetch<BillOfLadingQueuePage>('/api/imports/bill-of-lading-queue', {
  query: { page, status: statusFilter },
  server: false,
})

const reviewing = ref<BillOfLadingQueueRow | null>(null)
const feedback = ref('')

async function decisionRecorded(decision: 'approve' | 'reject') {
  feedback.value = `Bill of Lading ${decision === 'approve' ? 'approved' : 'rejected'} for ${reviewing.value?.reference}.`
  reviewing.value = null
  await refresh()
}

async function reloadQueue() {
  reviewing.value = null
  await refresh()
}

const statusLabels: Record<BillOfLadingQueueStatus, string> = {
  awaiting: 'Awaiting decision',
  approved: 'Approved',
  rejected: 'Rejected',
  on_hold: 'On hold',
}
const statusClasses: Record<BillOfLadingQueueStatus, string> = {
  awaiting: 'is-pending',
  approved: 'is-confirmed',
  rejected: 'is-cancelled',
  on_hold: 'is-released',
}
const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: businessTimeZone })
</script>

<template>
  <main class="v1-page workspace-page reservation-page">
    <header class="workspace-hero">
      <p class="eyebrow">CEO WORKSPACE</p>
      <h1>Bill of Lading approvals</h1>
      <p class="workspace-description">Purchased imports waiting for your Bill of Lading decision. Approval lets staff record the shipment; it does not record that a BL has been issued.</p>
    </header>
    <p v-if="feedback" class="reservation-feedback" role="status">{{ feedback }}</p>
    <div class="quotation-status-tabs" role="group" aria-label="Filter Bill of Lading status">
      <button v-for="tab in statusTabs" :key="tab.value" type="button" :class="{ 'is-active': statusFilter === tab.value }" :aria-pressed="statusFilter === tab.value" :disabled="status === 'pending'" @click="statusFilter = tab.value">
        {{ tab.label }}<template v-if="data"> ({{ data.counts[tab.value] }})</template>
      </button>
    </div>
    <p v-if="status === 'idle' || status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading Bill of Lading approvals…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>Bill of Lading approvals could not be loaded</h2>
      <p role="alert">Check your session and permissions.</p>
      <p class="reservation-empty-actions">
        <NuxtLink v-if="error.statusCode === 401" class="primary-button" to="/sign-in">Sign in</NuxtLink>
        <button v-else-if="error.statusCode !== 403" type="button" class="inventory-secondary" @click="refresh()">Try again</button>
      </p>
    </div>
    <div v-else-if="data" class="bl-queue-layout" :class="{ 'is-reviewing': reviewing }">
      <div>
        <div v-if="!data.imports.length" class="reservation-empty" role="status">
          <h2>No imports in this view</h2>
          <p>Imports appear here once their purchase is recorded.</p>
        </div>
        <div v-else class="reservation-table-wrap">
          <table class="reservation-table bl-queue-table">
            <thead>
              <tr><th scope="col">Import</th><th scope="col">Vehicle</th><th scope="col">Customer</th><th scope="col">Purchased</th><th scope="col">Last decision</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Action</span></th></tr>
            </thead>
            <tbody>
              <tr v-for="item in data.imports" :key="item.id">
                <td><strong>{{ item.reference }}</strong><small>{{ item.type === 'customer_specific' ? 'Customer import' : 'Company stock' }}</small></td>
                <td>{{ item.vehicle }}<small>{{ item.vehicleReference }}</small></td>
                <td>{{ item.customerName ?? '—' }}</td>
                <td class="inventory-nowrap">{{ dateFormatter.format(item.purchasedAt) }}</td>
                <td class="is-wrap">
                  <template v-if="item.lastDecidedAt">{{ dateFormatter.format(item.lastDecidedAt) }}<small>{{ item.lastDecidedBy }}<template v-if="item.lastNotes"> · {{ item.lastNotes }}</template></small></template>
                  <span v-else class="sale-muted">None yet</span>
                </td>
                <td><span class="reservation-status" :class="statusClasses[item.status]">{{ statusLabels[item.status] }}</span></td>
                <td>
                  <button v-if="item.status === 'awaiting' || item.status === 'rejected'" type="button" class="inventory-secondary" @click="feedback = ''; reviewing = item">Review</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <nav v-if="page > 1 || data.hasNextPage" class="inventory-pagination" aria-label="Bill of Lading pages">
          <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
          <span>Page {{ page }}</span>
          <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</button>
        </nav>
      </div>
      <aside v-if="reviewing" class="bl-queue-review">
        <ImportBillOfLadingForm
          :key="reviewing.id"
          :import-id="reviewing.id"
          :reference="reviewing.reference"
          :version="reviewing.version"
          @recorded="decisionRecorded"
          @reload="reloadQueue"
          @close="reviewing = null"
        />
      </aside>
    </div>
  </main>
</template>

<script setup lang="ts">
import { formatLkrMinorUnits, formatLkrForDisplay } from '../../../shared/money/lkr'
import { businessTimeZone } from '../../../shared/time/colombo'
import { companyStockImportListStatuses, decideImportOrderSchema } from '../../../shared/validation/vehicle-import'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Vehicle imports', robots: 'noindex, nofollow' })

const page = ref(1)
const searchInput = ref('')
const search = ref('')
const route = useRoute()
const importType = ref<'company_stock' | 'customer_specific'>(
  route.query.type === 'customer_specific' ? 'customer_specific' : 'company_stock',
)
const typeOptions: { label: string, value: typeof importType.value }[] = [
  { label: 'Company stock', value: 'company_stock' },
  { label: 'Customer-specific', value: 'customer_specific' },
]
const statusFilter = ref<typeof companyStockImportListStatuses[number]>('draft')
const statusOptions = computed(() => companyStockImportListStatuses.filter(value =>
  importType.value === 'company_stock' || value !== 'completed',
).map(value => ({
  value,
  label: value.charAt(0).toUpperCase() + value.slice(1),
})))
watch(statusFilter, () => {
  page.value = 1
}, { flush: 'sync' })
watch(importType, () => {
  page.value = 1
  statusFilter.value = 'draft'
}, { flush: 'sync' })
const { data, status, error, refresh } = await useFetch('/api/imports', {
  method: 'GET',
  query: { page, search, status: statusFilter, type: importType },
  server: false,
})
const { data: session } = await useFetch('/api/auth/session', {
  key: 'account-layout-session',
  server: false,
})

type Draft = NonNullable<typeof data.value>['imports'][number]
const draftUnderReview = ref<Draft | null>(null)
const orderForPurchase = ref<Draft | null>(null)
const importForBillOfLading = ref<Draft | null>(null)
const importForShipment = ref<Draft | null>(null)
const importForRelease = ref<Draft | null>(null)
const importForAgreement = ref<Draft | null>(null)
const agreementHistoryId = ref<string | null>(null)
const importForFinalPrice = ref<Draft | null>(null)
const paymentImportReference = ref<string | null>(null)
const lifecycleForm = ref<{ draft: Draft, action: 'hold' | 'resume' | 'cancel' | 'revoke-tracking' } | null>(null)
const dateMilestoneForm = ref<{
  draft: Draft
  milestone: 'sri-lanka-arrival' | 'customs-clearance'
  earliestAt: number
} | null>(null)
const hasOpenForm = computed(() => Boolean(
  draftUnderReview.value || orderForPurchase.value || importForBillOfLading.value
  || importForShipment.value || dateMilestoneForm.value || importForRelease.value
  || importForAgreement.value || importForFinalPrice.value || lifecycleForm.value || paymentImportReference.value,
))
const recordedVehicle = ref<{ id: string, reference: string } | null>(null)
const decision = ref<'approve' | 'reject'>('approve')
const reason = ref('')
const savingDecision = ref(false)
const staleReview = ref(false)
const decisionError = ref('')
const decisionNotice = ref('')
const decisionOptions: { label: string, value: 'approve' | 'reject' }[] = [
  { label: 'Approve and confirm order', value: 'approve' },
  { label: 'Reject and return to draft', value: 'reject' },
]

function reviewDraft(draft: Draft) {
  draftUnderReview.value = draft
  decision.value = 'approve'
  reason.value = ''
  staleReview.value = false
  decisionError.value = ''
  decisionNotice.value = ''
}

async function reloadDrafts() {
  draftUnderReview.value = null
  if (page.value === 1) {
    await refresh()
  } else {
    page.value = 1
  }
}

async function reloadAfterRelease() {
  importForRelease.value = null
  await reloadDrafts()
}

async function reloadAfterAgreement() {
  importForAgreement.value = null
  await reloadDrafts()
}

async function reloadAfterFinalPrice() {
  importForFinalPrice.value = null
  await reloadDrafts()
}

async function reloadAfterLifecycleAction() {
  lifecycleForm.value = null
  await reloadDrafts()
}

async function lifecycleActionSaved() {
  const form = lifecycleForm.value
  if (!form) return
  const outcomes = { hold: 'placed on hold', resume: 'resumed', cancel: 'cancelled' }
  if (form.action === 'revoke-tracking') {
    decisionNotice.value = `Customer tracking revoked for ${form.draft.reference}.`
  } else {
    decisionNotice.value = `${form.draft.reference} ${outcomes[form.action]}.`
    clearNuxtData('operational-vehicle-details')
  }
  if (form.action === 'cancel') {
    lifecycleForm.value = null
    statusFilter.value = 'cancelled'
  } else {
    await reloadAfterLifecycleAction()
  }
}

async function finalPriceApproved(amountMinor: number) {
  if (importForFinalPrice.value) {
    decisionNotice.value = `Final price of LKR ${formatLkrMinorUnits(amountMinor)} approved for ${importForFinalPrice.value.reference}.`
  }
  await reloadAfterFinalPrice()
}

async function agreementUploaded() {
  if (importForAgreement.value) {
    decisionNotice.value = `Signed agreement uploaded for ${importForAgreement.value.reference}.`
  }
  await reloadAfterAgreement()
}

async function vehicleReleased() {
  const cancelled = importForRelease.value?.status === 'cancelled'
  if (importForRelease.value) {
    const reference = importForRelease.value.reference
    decisionNotice.value = cancelled
      ? `Vehicle allocation released for cancelled import ${reference}.`
      : `Import ${reference} completed and released to company stock.`
  }
  importForRelease.value = null
  if (cancelled) await reloadDrafts()
  else statusFilter.value = 'completed'
}

async function reloadAfterPurchase() {
  orderForPurchase.value = null
  await reloadDrafts()
}

function purchaseRecorded(id: string, reference: string) {
  recordedVehicle.value = { id, reference }
  orderForPurchase.value = null
  statusFilter.value = 'purchased'
}

async function reloadAfterBillOfLading() {
  importForBillOfLading.value = null
  await reloadDrafts()
}

async function billOfLadingRecorded(decision: 'approve' | 'reject') {
  const reference = importForBillOfLading.value?.reference
  decisionNotice.value = decision === 'approve'
    ? `Bill of Lading approved for ${reference}.`
    : `Bill of Lading rejected for ${reference}. The import remains awaiting approval.`
  await reloadAfterBillOfLading()
}

async function reloadAfterShipment() {
  importForShipment.value = null
  await reloadDrafts()
}

async function shipmentRecorded() {
  if (importForShipment.value) {
    decisionNotice.value = `Shipment recorded for ${importForShipment.value.reference}.`
  }
  await reloadAfterShipment()
}

async function reloadAfterDateMilestone() {
  dateMilestoneForm.value = null
  await reloadDrafts()
}

async function dateMilestoneRecorded() {
  if (dateMilestoneForm.value) {
    const { draft, milestone } = dateMilestoneForm.value
    const label = milestone === 'sri-lanka-arrival' ? 'Sri Lanka arrival' : 'Customs clearance'
    decisionNotice.value = `${label} recorded for ${draft.reference}.`
  }
  await reloadAfterDateMilestone()
}

async function submitDecision() {
  const draft = draftUnderReview.value
  if (!draft || session.value?.role !== 'ceo' || savingDecision.value || staleReview.value) return

  const input = decideImportOrderSchema.safeParse({
    version: draft.version,
    decision: decision.value,
    reason: reason.value,
  })
  if (!input.success) {
    decisionError.value = 'Enter a reason of up to 500 characters.'
    return
  }

  const approving = input.data.decision === 'approve'
  const prompt = approving ? 'Confirm the order' : 'Reject the order'
  if (!window.confirm(`${prompt} for ${draft.reference}?`)) return

  savingDecision.value = true
  decisionError.value = ''
  try {
    await $fetch(`/api/imports/${draft.id}/order-decision`, {
      method: 'POST',
      body: input.data,
      retry: 0,
    })
    decisionNotice.value = approving
      ? `Order confirmed for ${draft.reference}.`
      : `Order rejected for ${draft.reference}. The import remains a draft.`
    await reloadDrafts()
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 409) {
      staleReview.value = true
      decisionError.value = approving && draft.type === 'customer_specific'
        ? 'Reload the draft and check that the customer is active and has an address, ID document, and signed agreement.'
        : 'This draft or your session has changed. Reload the draft list before reviewing again.'
    } else if (code === 401 || code === 403) {
      decisionError.value = 'Sign in as CEO to record an order decision.'
    } else {
      staleReview.value = true
      decisionError.value = 'Could not confirm that the decision was saved. Reload the draft list before reviewing again.'
    }
  } finally {
    savingDecision.value = false
  }
}

onBeforeRouteLeave(() => {
  if (savingDecision.value) return false
  if (draftUnderReview.value && reason.value.trim()) {
    return window.confirm('Leave this page and discard your unsaved order decision?')
  }
})

function applySearch() {
  page.value = 1
  search.value = searchInput.value.trim()
}

function clearSearch() {
  searchInput.value = ''
  applySearch()
}

const createdFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: businessTimeZone,
})
const decisionDateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeZone: businessTimeZone,
})

const selectedImportId = ref<string | null>(null)
const selectedImport = computed(() => data.value?.imports.find(item => item.id === selectedImportId.value) ?? data.value?.imports[0] ?? null)
function milestones(item: Draft) {
  const at = (value: number | null) => value === null ? null : decisionDateFormatter.format(value)
  return [
    { label: 'Bill of Lading approved', date: at(item.billOfLadingApprovedAt) },
    { label: item.shipmentMethod === 'roro' ? 'Shipped by RoRo' : 'Shipped by container', date: item.shipmentMethod ? at(item.shippedAt) : null },
    { label: 'Arrived in Sri Lanka', date: at(item.arrivedInSriLankaAt) },
    { label: 'Customs cleared', date: at(item.customsClearedAt) },
    { label: 'Arrived at branch', date: at(item.branchArrivedAt) },
    { label: 'Released', date: at(item.releasedAt) },
    { label: 'Cancelled', date: at(item.cancelledAt) },
    ...(session.value?.role === 'ceo' ? [{ label: 'Customer tracking revoked', date: at(item.trackingRevokedAt) }] : []),
  ].filter((entry): entry is { label: string, date: string } => entry.date !== null)
}
</script>


<template>
  <main class="v1-page imports-page">
    <header class="imports-heading">
      <div>
        <p class="eyebrow">IMPORT OPERATIONS</p>
        <h2>Import directory</h2>
        <p>Track company stock and customer orders from confirmation to branch arrival.</p>
      </div>
      <NuxtLink v-if="data && !error" :to="importType === 'customer_specific' ? '/imports/customer-specific/new' : '/imports/new'" class="primary-button">
        + Create import
      </NuxtLink>
    </header>
    <p v-if="decisionNotice" class="reservation-feedback" role="status">{{ decisionNotice }}</p>
    <ImportLifecycleActionForm
      v-if="session?.role === 'ceo' && lifecycleForm"
      :import-id="lifecycleForm.draft.id"
      :reference="lifecycleForm.draft.reference"
      :version="lifecycleForm.draft.version"
      :action="lifecycleForm.action"
      @saved="lifecycleActionSaved"
      @reload="reloadAfterLifecycleAction"
      @close="lifecycleForm = null"
    />
    <CustomerImportFinalPriceForm
      v-if="session?.role === 'ceo' && importForFinalPrice?.priceBasis && importForFinalPrice.agreedPriceMinor !== null && importForFinalPrice.minimumPriceMinor !== null"
      :import-id="importForFinalPrice.id"
      :reference="importForFinalPrice.reference"
      :version="importForFinalPrice.version"
      :price-basis="importForFinalPrice.priceBasis"
      :agreed-price-minor="importForFinalPrice.agreedPriceMinor"
      :minimum-price-minor="importForFinalPrice.minimumPriceMinor"
      @approved="finalPriceApproved"
      @reload="reloadAfterFinalPrice"
      @close="importForFinalPrice = null"
    />
    <CustomerImportAgreementForm
      v-if="importForAgreement && session?.role === 'ceo'"
      :import-id="importForAgreement.id"
      :reference="importForAgreement.reference"
      :version="importForAgreement.version"
      :has-signed-agreement="importForAgreement.hasSignedAgreement === true"
      @uploaded="agreementUploaded"
      @reload="reloadAfterAgreement"
      @close="importForAgreement = null"
    />
    <ImportVehicleReleaseForm
      v-if="importForRelease && session?.role === 'ceo'"
      :import-id="importForRelease.id"
      :reference="importForRelease.reference"
      :version="importForRelease.version"
      :cancelled="importForRelease.status === 'cancelled'"
      @released="vehicleReleased"
      @reload="reloadAfterRelease"
      @close="importForRelease = null"
    />
    <p v-if="recordedVehicle" class="reservation-feedback" role="status">
      Purchase recorded. Incoming vehicle
      <NuxtLink :to="`/inventory/vehicles/${recordedVehicle.id}`" class="reservation-link">
        {{ recordedVehicle.reference }}
      </NuxtLink>
      created.
    </p>
    <ImportPurchaseForm
      v-if="orderForPurchase && (session?.role === 'ceo' || session?.role === 'staff')"
      :import-id="orderForPurchase.id"
      :reference="orderForPurchase.reference"
      :version="orderForPurchase.version"
      :vehicle-requirements="orderForPurchase.vehicleRequirements"
      @recorded="purchaseRecorded"
      @reload="reloadAfterPurchase"
      @close="orderForPurchase = null"
    />
    <ImportBillOfLadingForm
      v-if="importForBillOfLading && session?.role === 'ceo'"
      :import-id="importForBillOfLading.id"
      :reference="importForBillOfLading.reference"
      :version="importForBillOfLading.version"
      @recorded="billOfLadingRecorded"
      @reload="reloadAfterBillOfLading"
      @close="importForBillOfLading = null"
    />
    <ImportShipmentForm
      v-if="importForShipment && importForShipment.billOfLadingApprovedAt !== null && (session?.role === 'ceo' || session?.role === 'staff')"
      :import-id="importForShipment.id"
      :reference="importForShipment.reference"
      :version="importForShipment.version"
      :approved-at="importForShipment.billOfLadingApprovedAt"
      @recorded="shipmentRecorded"
      @reload="reloadAfterShipment"
      @close="importForShipment = null"
    />
    <ImportMilestoneDateForm
      v-if="dateMilestoneForm && (session?.role === 'ceo' || session?.role === 'staff')"
      :import-id="dateMilestoneForm.draft.id"
      :reference="dateMilestoneForm.draft.reference"
      :version="dateMilestoneForm.draft.version"
      :milestone="dateMilestoneForm.milestone"
      :earliest-at="dateMilestoneForm.earliestAt"
      @recorded="dateMilestoneRecorded"
      @reload="reloadAfterDateMilestone"
      @close="dateMilestoneForm = null"
    />
    <form v-if="draftUnderReview && session?.role === 'ceo'" class="reservation-form import-form" @submit.prevent="submitDecision">
      <div class="reservation-form-heading">
        <p class="eyebrow">ORDER REVIEW</p>
        <h2>Review {{ draftUnderReview.reference }}</h2>
      </div>
      <p class="import-form-note whitespace-pre-wrap break-words">{{ draftUnderReview.vehicleRequirements }}</p>
      <fieldset :disabled="savingDecision || staleReview">
        <label>Decision
          <select v-model="decision" required>
            <option v-for="option in decisionOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
        </label>
        <label>Reason
          <textarea v-model="reason" maxlength="500" rows="3" required />
        </label>
      </fieldset>
      <p v-if="decisionError" class="reservation-feedback is-error" role="alert">{{ decisionError }}</p>
      <div class="reservation-detail-actions">
        <button v-if="!staleReview" type="submit" class="primary-button" :disabled="savingDecision">
          {{ savingDecision ? 'Saving…' : 'Record decision' }}
        </button>
        <button v-if="staleReview" type="button" class="inventory-secondary" @click="reloadDrafts">Reload drafts</button>
        <button v-else type="button" class="inventory-text-button" :disabled="savingDecision" @click="draftUnderReview = null">Close review</button>
      </div>
    </form>
    <form v-if="data && !error" class="import-toolbar" @submit.prevent="applySearch">
      <label>Import reference
        <span class="inventory-search-row">
          <input v-model="searchInput" type="search" maxlength="32" placeholder="Search by import reference">
          <button type="submit" class="inventory-secondary" :disabled="status === 'pending'">Search</button>
          <button v-if="search" type="button" class="inventory-text-button" :disabled="status === 'pending'" @click="clearSearch">Clear</button>
        </span>
      </label>
      <label>Import type
        <select v-model="importType" :disabled="status === 'pending' || hasOpenForm">
          <option v-for="option in typeOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </label>
      <label>Status
        <select v-model="statusFilter" :disabled="status === 'pending' || hasOpenForm">
          <option v-for="option in statusOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </label>
    </form>
    <p v-if="status === 'idle' || status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading imports…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>Imports could not be loaded</h2>
      <p role="alert">Check your session and permissions.</p>
      <p class="reservation-empty-actions">
        <NuxtLink v-if="error.statusCode === 401" class="primary-button" to="/sign-in">Sign in</NuxtLink>
        <button v-else-if="error.statusCode !== 403" type="button" class="inventory-secondary" @click="refresh()">Try again</button>
      </p>
    </div>
    <template v-else-if="data">
      <div v-if="!data.imports.length" class="reservation-empty" role="status">
        <h2>No imports found</h2>
        <p>{{ search ? 'No imports match that reference and status.' : 'No imports with this status on this page.' }}</p>
      </div>
      <div v-else class="import-directory-area">
        <div class="reservation-table-wrap">
          <table class="reservation-table import-table">
            <thead>
              <tr><th scope="col">Reference</th><th scope="col">Customer</th><th scope="col">Vehicle requirements</th><th scope="col">Status</th></tr>
            </thead>
            <tbody>
              <tr
                v-for="draft in data.imports" :key="draft.id" tabindex="0"
                :class="{ 'is-selected': selectedImport?.id === draft.id }"
                :aria-selected="selectedImport?.id === draft.id"
                @click="selectedImportId = draft.id" @keydown.enter="selectedImportId = draft.id"
              >
                <td><strong>{{ draft.reference }}</strong><small>{{ draft.type === 'customer_specific' ? 'Customer order' : 'Company stock' }}</small></td>
                <td>{{ draft.customerReference ?? 'Company stock' }}</td>
                <td class="import-requirements-cell">{{ draft.vehicleRequirements }}</td>
                <td>
                  <span class="import-status" :class="`is-${draft.status}`">{{ draft.status }}</span>
                  <small v-if="draft.heldAt !== null" class="import-hold">On hold</small>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <aside v-if="selectedImport" :key="selectedImport.id" class="import-detail" aria-labelledby="import-detail-heading">
          <div class="import-detail-head">
            <div>
              <p class="eyebrow">{{ selectedImport.type === 'customer_specific' ? 'CUSTOMER ORDER' : 'COMPANY STOCK' }}</p>
              <h3 id="import-detail-heading">{{ selectedImport.reference }}</h3>
            </div>
            <div class="import-detail-head-actions">
              <span v-if="selectedImport.heldAt !== null" class="import-status is-pending">On hold</span>
              <span class="import-status" :class="`is-${selectedImport.status}`">{{ selectedImport.status }}</span>
            </div>
          </div>
          <div class="import-facts">
            <article v-if="selectedImport.customerReference"><small>Customer</small><strong>{{ selectedImport.customerReference }}</strong></article>
            <article><small>Created</small><strong>{{ createdFormatter.format(selectedImport.createdAt) }}</strong></article>
            <article class="import-wide"><small>Vehicle requirements</small><strong class="whitespace-pre-wrap">{{ selectedImport.vehicleRequirements }}</strong></article>
            <article v-if="session?.role === 'ceo' && selectedImport.finalPriceMinor !== null"><small>Approved final price</small><strong>LKR {{ formatLkrForDisplay(selectedImport.finalPriceMinor) }}</strong></article>
            <article v-if="selectedImport.vehicleId">
              <small>Vehicle</small>
              <strong>
                <NuxtLink :to="`/inventory/vehicles/${selectedImport.vehicleId}`" class="reservation-link">
                  {{ selectedImport.status === 'purchased' && selectedImport.heldAt === null && selectedImport.customsClearedAt !== null && selectedImport.branchArrivedAt === null ? 'Open vehicle to record branch arrival' : 'View vehicle' }}
                </NuxtLink>
              </strong>
            </article>
          </div>
          <section class="import-timeline">
            <div class="import-section-heading"><h4>Milestone timeline</h4><span>Sri Lanka dates</span></div>
            <ol v-if="milestones(selectedImport).length">
              <li v-for="item in milestones(selectedImport)" :key="item.label">
                <span class="import-timeline-dot" /><div><strong>{{ item.label }}</strong><time>{{ item.date }}</time></div>
              </li>
            </ol>
            <p v-else class="import-subtle">No milestones have been recorded yet.</p>
          </section>
          <section v-if="session?.role === 'ceo' && selectedImport.type === 'customer_specific'" class="import-side-sections">
            <div class="import-section-heading"><h4>Signed agreement</h4></div>
            <div class="import-detail-actions">
              <button v-if="selectedImport.status === 'draft'" type="button" class="inventory-secondary" :disabled="hasOpenForm" @click="importForAgreement = selectedImport">
                {{ selectedImport.hasSignedAgreement ? 'Upload new agreement version' : 'Upload signed agreement' }}
              </button>
              <a v-if="selectedImport.hasSignedAgreement" :href="`/api/imports/${selectedImport.id}/agreement`" download class="inventory-secondary">Download latest agreement</a>
              <button v-if="selectedImport.hasSignedAgreement" type="button" class="inventory-text-button" @click="agreementHistoryId = agreementHistoryId === selectedImport.id ? null : selectedImport.id">
                {{ agreementHistoryId === selectedImport.id ? 'Hide agreement history' : 'View agreement history' }}
              </button>
            </div>
            <p v-if="!selectedImport.hasSignedAgreement && selectedImport.status !== 'draft'" class="import-subtle">No signed agreement uploaded.</p>
            <AgreementVersionHistory v-if="agreementHistoryId === selectedImport.id" kind="import" :record-id="selectedImport.id" />
          </section>
          <p v-if="selectedImport.type === 'customer_specific' && selectedImport.status === 'confirmed' && selectedImport.heldAt === null && !selectedImport.canRecordPurchase" class="import-limitation">
            Purchase requires an active customer and a fully verified advance.
          </p>
          <div class="import-detail-actions">
            <button v-if="session?.role === 'ceo' && selectedImport.status === 'draft'" type="button" class="primary-button" :disabled="hasOpenForm" @click="reviewDraft(selectedImport)">Review order</button>
            <button v-if="(session?.role === 'ceo' || session?.role === 'staff') && selectedImport.canRecordPurchase" type="button" class="primary-button" :disabled="hasOpenForm" @click="orderForPurchase = selectedImport">Record purchase</button>
            <button v-if="session?.role === 'ceo' && selectedImport.type === 'customer_specific' && (selectedImport.status === 'confirmed' || selectedImport.status === 'purchased')" type="button" class="inventory-secondary" :disabled="hasOpenForm" :aria-label="`Payments for ${selectedImport.reference}`" @click="paymentImportReference = selectedImport.reference">Payments</button>
            <button v-if="session?.role === 'ceo' && selectedImport.status === 'purchased' && selectedImport.heldAt === null && selectedImport.billOfLadingApprovedAt === null" type="button" class="inventory-secondary" :disabled="hasOpenForm" @click="importForBillOfLading = selectedImport">Review Bill of Lading</button>
            <button v-if="(session?.role === 'ceo' || session?.role === 'staff') && selectedImport.status === 'purchased' && selectedImport.heldAt === null && selectedImport.billOfLadingApprovedAt !== null && selectedImport.shippedAt === null" type="button" class="inventory-secondary" :disabled="hasOpenForm" @click="importForShipment = selectedImport">Record shipment</button>
            <button v-if="(session?.role === 'ceo' || session?.role === 'staff') && selectedImport.status === 'purchased' && selectedImport.heldAt === null && selectedImport.shippedAt !== null && selectedImport.arrivedInSriLankaAt === null" type="button" class="inventory-secondary" :disabled="hasOpenForm" @click="dateMilestoneForm = { draft: selectedImport, milestone: 'sri-lanka-arrival', earliestAt: selectedImport.shippedAt }">Record Sri Lanka arrival</button>
            <button v-if="(session?.role === 'ceo' || session?.role === 'staff') && selectedImport.status === 'purchased' && selectedImport.heldAt === null && selectedImport.arrivedInSriLankaAt !== null && selectedImport.customsClearedAt === null" type="button" class="inventory-secondary" :disabled="hasOpenForm" @click="dateMilestoneForm = { draft: selectedImport, milestone: 'customs-clearance', earliestAt: selectedImport.arrivedInSriLankaAt }">Record customs clearance</button>
            <button v-if="session?.role === 'ceo' && selectedImport.type === 'customer_specific' && selectedImport.status === 'purchased' && selectedImport.heldAt === null && selectedImport.branchArrivedAt !== null && selectedImport.customsClearedAt !== null && selectedImport.finalPriceMinor === null" type="button" class="inventory-secondary" :disabled="hasOpenForm" @click="importForFinalPrice = selectedImport">Approve final price</button>
            <button v-if="session?.role === 'ceo' && selectedImport.type === 'company_stock' && selectedImport.status === 'purchased' && selectedImport.heldAt === null && selectedImport.customsClearedAt !== null && selectedImport.branchArrivedAt !== null" type="button" class="inventory-secondary" :disabled="hasOpenForm" @click="importForRelease = selectedImport">Release to company stock</button>
            <button v-if="session?.role === 'ceo' && selectedImport.type === 'customer_specific' && selectedImport.status === 'cancelled' && selectedImport.vehicleId && selectedImport.releasedAt === null" type="button" class="inventory-secondary" :disabled="hasOpenForm" @click="importForRelease = selectedImport">Release vehicle allocation</button>
            <button v-if="session?.role === 'ceo' && (selectedImport.status === 'confirmed' || selectedImport.status === 'purchased')" type="button" class="inventory-secondary" :disabled="hasOpenForm" @click="lifecycleForm = { draft: selectedImport, action: selectedImport.heldAt === null ? 'hold' : 'resume' }">
              {{ selectedImport.heldAt === null ? 'Place on hold' : 'Resume import' }}
            </button>
            <button v-if="session?.role === 'ceo' && selectedImport.type === 'customer_specific' && (selectedImport.status === 'confirmed' || selectedImport.status === 'purchased') && selectedImport.trackingRevokedAt === null" type="button" class="inventory-secondary" :disabled="hasOpenForm" @click="lifecycleForm = { draft: selectedImport, action: 'revoke-tracking' }">Revoke customer tracking</button>
            <button v-if="session?.role === 'ceo' && selectedImport.status !== 'completed' && selectedImport.status !== 'cancelled'" type="button" class="inventory-danger" :disabled="hasOpenForm" @click="lifecycleForm = { draft: selectedImport, action: 'cancel' }">Cancel import</button>
          </div>
        </aside>
      </div>
      <nav v-if="page > 1 || data.hasNextPage" class="inventory-pagination" aria-label="Import pages">
        <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
        <span>Page {{ page }}</span>
        <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</button>
      </nav>
    </template>
    <UModal :open="paymentImportReference !== null" scrollable :dismissible="false" :close="false" :title="paymentImportReference ? `Payments for ${paymentImportReference}` : 'Import payments'" :ui="{ content: 'sm:max-w-3xl' }">
      <template #body>
        <ImportPaymentWorkspace v-if="paymentImportReference" :key="paymentImportReference" :initial-reference="paymentImportReference" embedded @close="paymentImportReference = null" />
      </template>
    </UModal>
  </main>
</template>

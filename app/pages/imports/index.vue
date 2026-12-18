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
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-5 px-4 py-10">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold">Vehicle imports</h1>
      <UButton v-if="data && !error" :to="importType === 'customer_specific' ? '/imports/customer-specific/new' : '/imports/new'">
        New import
      </UButton>
    </div>
    <p v-if="decisionNotice" role="status">{{ decisionNotice }}</p>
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
    <p v-if="recordedVehicle" role="status">
      Purchase recorded. Incoming vehicle
      <NuxtLink :to="`/inventory/vehicles/${recordedVehicle.id}`" class="text-primary underline">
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
    <UCard v-if="draftUnderReview && session?.role === 'ceo'">
      <template #header>
        <h2 class="text-lg font-semibold">Review {{ draftUnderReview.reference }}</h2>
      </template>
      <p class="mb-4 whitespace-pre-wrap break-words">{{ draftUnderReview.vehicleRequirements }}</p>
      <form @submit.prevent="submitDecision">
        <fieldset class="space-y-4" :disabled="savingDecision || staleReview">
          <UFormField label="Decision" required>
            <USelect v-model="decision" :items="decisionOptions" />
          </UFormField>
          <UFormField label="Reason" required>
            <UTextarea v-model="reason" class="w-full" :maxlength="500" required />
          </UFormField>
          <UButton type="submit" :loading="savingDecision" :disabled="savingDecision || staleReview">
            Record decision
          </UButton>
        </fieldset>
        <p v-if="decisionError" role="alert" class="mt-3 text-error">{{ decisionError }}</p>
        <UButton v-if="staleReview" class="mt-3" type="button" variant="outline" @click="reloadDrafts">
          Reload drafts
        </UButton>
        <UButton v-else class="mt-3" type="button" variant="ghost" :disabled="savingDecision" @click="draftUnderReview = null">
          Close review
        </UButton>
      </form>
    </UCard>
    <form v-if="data && !error" class="flex flex-wrap items-end gap-3" @submit.prevent="applySearch">
      <UFormField label="Import reference">
        <UInput v-model="searchInput" type="search" :maxlength="32" />
      </UFormField>
      <UButton type="submit" :disabled="status === 'pending'">Search</UButton>
      <UButton v-if="search" type="button" variant="ghost" :disabled="status === 'pending'" @click="clearSearch">
        Clear
      </UButton>
    </form>
    <UFormField v-if="data && !error" label="Import type">
      <USelect v-model="importType" :items="typeOptions" :disabled="status === 'pending' || hasOpenForm" />
    </UFormField>
    <UFormField v-if="data && !error" label="Filter by status">
      <USelect v-model="statusFilter" :items="statusOptions" :disabled="status === 'pending' || hasOpenForm" />
    </UFormField>
    <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading imports…" />
    <div v-else-if="error" class="space-y-3">
      <p role="alert">Imports could not be loaded. Check your session and permissions.</p>
      <UButton v-if="error.statusCode === 401" to="/sign-in">Sign in</UButton>
      <UButton v-else-if="error.statusCode !== 403" variant="outline" @click="refresh()">Try again</UButton>
    </div>
    <template v-else-if="data">
      <p v-if="!data.imports.length" role="status">
        {{ search ? 'No imports match that reference and status.' : 'No imports with this status on this page.' }}
      </p>
      <ul v-else class="divide-y divide-default">
        <li v-for="draft in data.imports" :key="draft.id" class="space-y-1 py-3">
          <p class="font-medium">{{ draft.reference }} · <span class="capitalize">{{ draft.status }}</span></p>
          <UBadge v-if="draft.heldAt !== null" color="warning" variant="subtle">On hold</UBadge>
          <p v-if="draft.customerReference" class="text-sm">Customer {{ draft.customerReference }}</p>
          <UButton
            v-if="session?.role === 'ceo' && draft.type === 'customer_specific' && (draft.status === 'confirmed' || draft.status === 'purchased')"
            variant="outline"
            :disabled="hasOpenForm"
            :aria-label="`Payments for ${draft.reference}`"
            @click="paymentImportReference = draft.reference"
          >Payments</UButton>
          <div v-if="session?.role === 'ceo' && draft.type === 'customer_specific'" class="flex flex-wrap items-center gap-2">
            <UButton v-if="draft.status === 'draft'" variant="outline" :disabled="hasOpenForm" @click="importForAgreement = draft">
              {{ draft.hasSignedAgreement ? 'Upload new agreement version' : 'Upload signed agreement' }}
            </UButton>
            <a v-if="draft.hasSignedAgreement" :href="`/api/imports/${draft.id}/agreement`" download class="text-sm text-primary underline">
              Download latest agreement
            </a>
            <UButton
              v-if="draft.hasSignedAgreement" type="button" variant="link"
              @click="agreementHistoryId = agreementHistoryId === draft.id ? null : draft.id">
              {{ agreementHistoryId === draft.id ? 'Hide agreement history' : 'View agreement history' }}
            </UButton>
          </div>
          <AgreementVersionHistory v-if="agreementHistoryId === draft.id" kind="import" :record-id="draft.id" />
          <p class="whitespace-pre-wrap break-words">{{ draft.vehicleRequirements }}</p>
          <p class="text-sm text-muted">Created {{ createdFormatter.format(draft.createdAt) }} (Sri Lanka time)</p>
          <NuxtLink v-if="draft.vehicleId" :to="`/inventory/vehicles/${draft.vehicleId}`" class="text-sm text-primary underline">
            {{ draft.status === 'purchased' && draft.heldAt === null && draft.customsClearedAt !== null && draft.branchArrivedAt === null ? 'Open vehicle to record branch arrival' : 'View vehicle' }}
          </NuxtLink>
          <p v-if="draft.status === 'purchased' || draft.status === 'completed'" class="text-sm">
            <template v-if="draft.billOfLadingApprovedAt !== null">
              Bill of Lading approved {{ decisionDateFormatter.format(draft.billOfLadingApprovedAt) }}
            </template>
            <template v-else>Bill of Lading awaiting approval</template>
          </p>
          <p v-if="draft.shippedAt !== null && draft.shipmentMethod" class="text-sm">
            Shipped by {{ draft.shipmentMethod === 'roro' ? 'RoRo' : 'container' }}
            on {{ decisionDateFormatter.format(draft.shippedAt) }}
          </p>
          <p v-if="draft.arrivedInSriLankaAt !== null" class="text-sm">
            Arrived in Sri Lanka on {{ decisionDateFormatter.format(draft.arrivedInSriLankaAt) }}
          </p>
          <p v-if="draft.customsClearedAt !== null" class="text-sm">
            Customs cleared on {{ decisionDateFormatter.format(draft.customsClearedAt) }}
          </p>
          <p v-if="draft.branchArrivedAt !== null" class="text-sm">
            Arrived at branch on {{ decisionDateFormatter.format(draft.branchArrivedAt) }}
          </p>
          <p v-if="draft.releasedAt !== null" class="text-sm">
            Released on {{ decisionDateFormatter.format(draft.releasedAt) }}
          </p>
          <p v-if="draft.cancelledAt !== null" class="text-sm">
            Cancelled on {{ decisionDateFormatter.format(draft.cancelledAt) }}
          </p>
          <p v-if="session?.role === 'ceo' && draft.trackingRevokedAt !== null" class="text-sm">
            Customer tracking revoked on {{ decisionDateFormatter.format(draft.trackingRevokedAt) }}
          </p>
          <p v-if="session?.role === 'ceo' && draft.finalPriceMinor !== null" class="text-sm">
            Approved final price LKR {{ formatLkrForDisplay(draft.finalPriceMinor) }}
          </p>
          <UButton
            v-if="session?.role === 'ceo' && draft.status === 'draft'"
            variant="outline"
            :disabled="hasOpenForm"
            @click="reviewDraft(draft)"
          >
            Review order
          </UButton>
          <UButton
            v-if="(session?.role === 'ceo' || session?.role === 'staff') && draft.canRecordPurchase"
            variant="outline"
            :disabled="hasOpenForm"
            @click="orderForPurchase = draft"
          >
            Record purchase
          </UButton>
          <p v-if="draft.type === 'customer_specific' && draft.status === 'confirmed' && draft.heldAt === null && !draft.canRecordPurchase" class="text-sm text-muted">
            Purchase requires an active customer and a fully verified advance.
          </p>
          <UButton
            v-if="session?.role === 'ceo' && draft.status === 'purchased' && draft.heldAt === null && draft.billOfLadingApprovedAt === null"
            variant="outline"
            :disabled="hasOpenForm"
            @click="importForBillOfLading = draft"
          >
            Review Bill of Lading
          </UButton>
          <UButton
            v-if="(session?.role === 'ceo' || session?.role === 'staff') && draft.status === 'purchased' && draft.heldAt === null && draft.billOfLadingApprovedAt !== null && draft.shippedAt === null"
            variant="outline"
            :disabled="hasOpenForm"
            @click="importForShipment = draft"
          >
            Record shipment
          </UButton>
          <UButton
            v-if="(session?.role === 'ceo' || session?.role === 'staff') && draft.status === 'purchased' && draft.heldAt === null && draft.shippedAt !== null && draft.arrivedInSriLankaAt === null"
            variant="outline"
            :disabled="hasOpenForm"
            @click="dateMilestoneForm = { draft, milestone: 'sri-lanka-arrival', earliestAt: draft.shippedAt }"
          >
            Record Sri Lanka arrival
          </UButton>
          <UButton
            v-if="(session?.role === 'ceo' || session?.role === 'staff') && draft.status === 'purchased' && draft.heldAt === null && draft.arrivedInSriLankaAt !== null && draft.customsClearedAt === null"
            variant="outline"
            :disabled="hasOpenForm"
            @click="dateMilestoneForm = { draft, milestone: 'customs-clearance', earliestAt: draft.arrivedInSriLankaAt }"
          >
            Record customs clearance
          </UButton>
          <UButton
            v-if="session?.role === 'ceo' && draft.type === 'customer_specific' && draft.status === 'purchased' && draft.heldAt === null && draft.branchArrivedAt !== null && draft.customsClearedAt !== null && draft.finalPriceMinor === null"
            variant="outline"
            :disabled="hasOpenForm"
            @click="importForFinalPrice = draft"
          >
            Approve final price
          </UButton>
          <UButton
            v-if="session?.role === 'ceo' && draft.type === 'company_stock' && draft.status === 'purchased' && draft.heldAt === null && draft.customsClearedAt !== null && draft.branchArrivedAt !== null"
            variant="outline"
            :disabled="hasOpenForm"
            @click="importForRelease = draft"
          >
            Release to company stock
          </UButton>
          <UButton
            v-if="session?.role === 'ceo' && draft.type === 'customer_specific' && draft.status === 'cancelled' && draft.vehicleId && draft.releasedAt === null"
            variant="outline"
            :disabled="hasOpenForm"
            @click="importForRelease = draft"
          >
            Release vehicle allocation
          </UButton>
          <UButton
            v-if="session?.role === 'ceo' && (draft.status === 'confirmed' || draft.status === 'purchased')"
            variant="outline"
            :disabled="hasOpenForm"
            @click="lifecycleForm = { draft, action: draft.heldAt === null ? 'hold' : 'resume' }"
          >
            {{ draft.heldAt === null ? 'Place on hold' : 'Resume import' }}
          </UButton>
          <UButton
            v-if="session?.role === 'ceo' && draft.status !== 'completed' && draft.status !== 'cancelled'"
            color="error"
            variant="outline"
            :disabled="hasOpenForm"
            @click="lifecycleForm = { draft, action: 'cancel' }"
          >
            Cancel import
          </UButton>
          <UButton
            v-if="session?.role === 'ceo' && draft.type === 'customer_specific' && (draft.status === 'confirmed' || draft.status === 'purchased') && draft.trackingRevokedAt === null"
            variant="outline"
            :disabled="hasOpenForm"
            @click="lifecycleForm = { draft, action: 'revoke-tracking' }"
          >
            Revoke customer tracking
          </UButton>
        </li>
      </ul>
      <nav v-if="page > 1 || data.hasNextPage" class="flex items-center gap-3" aria-label="Import pages">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</UButton>
      </nav>
    </template>
    <UModal :open="paymentImportReference !== null" scrollable :dismissible="false" :close="false" :title="paymentImportReference ? `Payments for ${paymentImportReference}` : 'Import payments'" :ui="{ content: 'sm:max-w-3xl' }">
      <template #body>
        <ImportPaymentWorkspace v-if="paymentImportReference" :key="paymentImportReference" :initial-reference="paymentImportReference" embedded @close="paymentImportReference = null" />
      </template>
    </UModal>
  </main>
</template>

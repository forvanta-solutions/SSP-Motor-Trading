<script setup lang="ts">
import { formatLkrForDisplay } from '../../../shared/money/lkr'
import { businessTimeZone } from '../../../shared/time/colombo'
import { cancelQuotationSchema, decideQuotationSchema } from '../../../shared/validation/quotation'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Quotation details', robots: 'noindex, nofollow' })

const route = useRoute()
const quotationId = computed(() => String(route.params.quotationId))
const selectedRevision = ref<number>()
const historyPage = ref(1)
const { data: quote, status, error, refresh } = await useFetch(() => `/api/quotations/${quotationId.value}` as const, {
  method: 'GET',
  server: false,
  query: { revision: selectedRevision, historyPage },
})
const review = ref<{
  id: string
  revision: number
  mode: 'review' | 'cancel'
  decision: 'approve' | 'reject' | undefined
  reason: string
} | null>(null)
const saving = ref(false)
const reloadRequired = ref(false)
const actionError = ref('')
const snapshotError = ref('')
const notice = ref('')
const decisionLabels = { approve: 'Approved', reject: 'Rejected' }
const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: businessTimeZone })
const settlementLabels = { customer: 'Customer', finance_company: 'Finance company', both: 'Customer and finance company' }
const decisionOptions = computed<{ label: string, value: 'approve' | 'reject' }[]>(() => {
  const rejection = { label: 'Reject revision', value: 'reject' as const }
  return quote.value?.requiresCeoPriceApproval ? [rejection] : [{ label: 'Approve revision', value: 'approve' }, rejection]
})

function openReview(mode: 'review' | 'cancel') {
  const current = quote.value
  if (!current || !(mode === 'cancel' ? current.canCancel : current.canReview)) return
  review.value = { id: current.id, revision: current.revision, mode, decision: undefined, reason: '' }
  actionError.value = ''
}

function viewRevision(revision?: number) {
  if (review.value || saving.value) return
  selectedRevision.value = revision
  notice.value = ''
  snapshotError.value = ''
}

async function prepareDocument() {
  const current = quote.value
  if (!current?.canPrepareDocument || saving.value) return
  if (!window.confirm(`Prepare the quotation document from revision ${current.revision} of ${current.reference}?`)) return

  saving.value = true
  snapshotError.value = ''
  notice.value = ''
  try {
    await $fetch(`/api/quotations/${current.id}/document-snapshot`, {
      method: 'POST',
      body: { revision: current.revision },
      retry: 0,
    })
    notice.value = 'Quotation document snapshot prepared.'
    await refresh()
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 401 || code === 403) {
      snapshotError.value = 'Sign in as CEO or Manager to prepare the quotation document.'
    } else {
      snapshotError.value = 'Could not confirm preparation. Check the current revision and document status before trying again.'
      await refresh()
    }
  } finally {
    saving.value = false
  }
}

function canLeave() {
  return !saving.value && (!review.value?.reason.trim() || window.confirm('Discard the unsaved quotation decision?'))
}

onBeforeRouteLeave(canLeave)

async function reloadQuotation() {
  review.value = null
  reloadRequired.value = false
  actionError.value = ''
  await refresh()
}

async function submitDecision() {
  const current = review.value
  const offer = quote.value
  if (!current || !offer || saving.value || reloadRequired.value) return
  const cancelling = current.mode === 'cancel'
  if (!(cancelling ? offer.canCancel : offer.canReview)) return
  const body = { revision: current.revision, reason: current.reason }
  const input = cancelling
    ? cancelQuotationSchema.safeParse(body)
    : decideQuotationSchema.safeParse({ ...body, decision: current.decision })
  if (!input.success) {
    actionError.value = cancelling ? 'Enter a cancellation reason of up to 500 characters.'
      : 'Select a decision and enter a reason of up to 500 characters.'
    return
  }
  const action = cancelling ? 'Cancel' : current.decision === 'approve' ? 'Approve' : 'Reject'
  if (!window.confirm(`${action} revision ${current.revision} of ${offer.reference}?`)) return

  saving.value = true
  actionError.value = ''
  try {
    const endpoint = cancelling ? 'cancel' : 'decision'
    await $fetch(`/api/quotations/${current.id}/${endpoint}`, { method: 'POST', body: input.data, retry: 0 })
    notice.value = cancelling ? 'Quotation revision cancelled.'
      : current.decision === 'approve' ? 'Quotation revision approved.' : 'Quotation revision rejected.'
    await reloadQuotation()
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    reloadRequired.value = true
    actionError.value = code === 401 || code === 403
      ? 'Sign in as CEO or Manager to change the quotation status.'
      : 'Reload the quotation and check its current revision, validity, and price before trying again.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="v1-page workspace-page">
    <NuxtLink to="/quotations" class="workspace-back">← Back to quotations</NuxtLink>
    <p v-if="notice" class="reservation-feedback" role="status">{{ notice }}</p>
    <p v-if="snapshotError" class="reservation-feedback is-error" role="alert">{{ snapshotError }}</p>
    <p v-if="status === 'idle' || status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading quotation…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>Quotation unavailable</h2>
      <p role="alert">Check the reference and your permissions.</p>
      <p v-if="selectedRevision !== undefined" class="reservation-empty-actions">
        <button type="button" class="inventory-secondary" @click="viewRevision()">View latest revision</button>
      </p>
    </div>
    <div v-else-if="quote" class="record-grid">
      <div class="record-main">
        <section class="staff-record-detail" aria-labelledby="quotation-heading">
          <p class="public-eyebrow">{{ quote.type === 'import' ? 'IMPORT QUOTATION' : 'LOCAL QUOTATION' }} · REVISION {{ quote.revision }}</p>
          <h1 id="quotation-heading">{{ quote.reference }}</h1>
          <p>
            <span class="quotation-status" :class="`is-${quote.status}`">{{ quote.status }}</span>
            <template v-if="!quote.isCurrentRevision"> Earlier revision</template>
          </p>
          <dl class="record-facts">
            <div><dt>Customer</dt><dd>{{ quote.customerName }}<small>{{ quote.customerReference }}</small></dd></div>
            <div>
              <dt>{{ quote.vehicleReference ? 'Vehicle' : 'Vehicle requirements' }}</dt>
              <dd class="whitespace-pre-wrap">{{ quote.vehicleReference || quote.vehicleRequirements }}</dd>
            </div>
            <div><dt>Quoted price</dt><dd>LKR {{ formatLkrForDisplay(quote.quotedPriceMinor) }}<small>{{ quote.priceBasis }}</small></dd></div>
            <div><dt>Valid through</dt><dd>{{ dateFormatter.format(quote.expiresAt - 1) }}<small>Sri Lanka date</small></dd></div>
            <div v-if="quote.type === 'import'"><dt>Advance</dt><dd>LKR {{ formatLkrForDisplay(quote.advanceMinor) }}</dd></div>
            <div><dt>Down payment</dt><dd>LKR {{ formatLkrForDisplay(quote.downPaymentMinor) }}<small>{{ quote.downPaymentTiming }}</small></dd></div>
            <div><dt>Planned final balance</dt><dd>LKR {{ formatLkrForDisplay(quote.finalBalanceMinor) }}<small>{{ settlementLabels[quote.finalSettlementSource] }}</small></dd></div>
            <div v-if="quote.warranty"><dt>Warranty</dt><dd class="whitespace-pre-wrap">{{ quote.warranty }}</dd></div>
            <div v-if="quote.deliveryEstimate"><dt>Delivery estimate</dt><dd class="whitespace-pre-wrap">{{ quote.deliveryEstimate }}</dd></div>
            <div v-if="quote.decidedAt !== null">
              <dt>{{ quote.decision ? decisionLabels[quote.decision] : 'Decision recorded' }}</dt>
              <dd class="whitespace-pre-wrap">{{ dateFormatter.format(quote.decidedAt) }}<small>{{ quote.decisionReason }}</small></dd>
            </div>
            <div v-if="quote.snapshotCapturedAt !== null">
              <dt>Document snapshot</dt>
              <dd>
                Prepared {{ dateFormatter.format(quote.snapshotCapturedAt) }}
                <small v-if="quote.canDownloadPreview"><a :href="`/api/quotations/${quote.id}/preview.pdf?revision=${quote.revision}`" download>Download internal PDF preview</a></small>
              </dd>
            </div>
            <div v-if="quote.cancelledAt !== null">
              <dt>Cancellation</dt>
              <dd class="whitespace-pre-wrap">Cancelled {{ dateFormatter.format(quote.cancelledAt) }}<small v-if="quote.cancellationReason">{{ quote.cancellationReason }}</small></dd>
            </div>
          </dl>
          <div v-if="quote.terms" class="quotation-preview-terms">
            <h2>Terms</h2>
            <p class="whitespace-pre-wrap break-words">{{ quote.terms }}</p>
          </div>
        </section>
        <section class="staff-record-detail" aria-labelledby="quotation-history-heading">
          <div class="record-section-head">
            <h2 id="quotation-history-heading">Revision history</h2>
            <button v-if="selectedRevision !== undefined" type="button" class="inventory-text-button" :disabled="!!review || saving" @click="viewRevision()">View latest revision</button>
          </div>
          <ul class="record-history">
            <li v-for="entry in quote.history" :key="entry.revision">
              <div>
                <strong>Revision {{ entry.revision }} · {{ entry.cancelledAt !== null ? 'Cancelled' : entry.decision ? decisionLabels[entry.decision] : 'Draft' }}</strong>
                <small>{{ dateFormatter.format(entry.createdAt) }}</small>
              </div>
              <button v-if="entry.revision !== quote.revision" type="button" class="inventory-secondary" :disabled="!!review || saving" @click="viewRevision(entry.revision)">View revision {{ entry.revision }}</button>
              <span v-else class="record-history-current">Viewing</span>
            </li>
          </ul>
          <nav v-if="historyPage > 1 || quote.hasMoreHistory" class="inventory-pagination" aria-label="Quotation history pages">
            <button type="button" class="inventory-secondary" :disabled="historyPage === 1 || !!review || saving" @click="historyPage--">Previous</button>
            <span>Page {{ historyPage }}</span>
            <button type="button" class="inventory-secondary" :disabled="!quote.hasMoreHistory || historyPage >= 100_000 || !!review || saving" @click="historyPage++">Next</button>
          </nav>
        </section>
      </div>
      <div class="record-side">
        <div v-if="quote.isCurrentRevision && !review" class="vehicle-record-actions">
          <p v-if="quote.canReview && quote.requiresCeoPriceApproval" class="record-side-note">CEO approval is required for this local offer price.</p>
          <NuxtLink :to="{ path: '/quotations/new', query: { revise: quote.id } }" class="inventory-secondary" :class="{ 'is-disabled': saving }">
            {{ quote.status === 'cancelled' || quote.status === 'expired' ? 'Renew quotation' : 'Create revision' }}
          </NuxtLink>
          <button v-if="quote.canReview" type="button" class="primary-button" :disabled="saving" @click="openReview('review')">Review quotation</button>
          <button v-if="quote.canPrepareDocument" type="button" class="inventory-primary" :disabled="saving" @click="prepareDocument">
            {{ saving ? 'Preparing…' : 'Prepare quotation document' }}
          </button>
          <button v-if="quote.canCancel" type="button" class="inventory-danger" :disabled="saving" @click="openReview('cancel')">Cancel quotation</button>
        </div>
        <form v-if="review" class="reservation-form" @submit.prevent="submitDecision">
          <p class="eyebrow">{{ review.mode === 'cancel' ? 'CANCEL QUOTATION' : 'QUOTATION REVIEW' }}</p>
          <h2>{{ review.mode === 'cancel' ? 'Cancel' : 'Review' }} revision {{ review.revision }}</h2>
          <fieldset :disabled="saving || reloadRequired">
            <label v-if="review.mode === 'review'">Decision
              <select v-model="review.decision" required>
                <option :value="undefined" disabled>Select a decision</option>
                <option v-for="option in decisionOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
              </select>
            </label>
            <label>Reason
              <textarea v-model="review.reason" maxlength="500" rows="4" required />
            </label>
          </fieldset>
          <p v-if="actionError" class="reservation-feedback is-error" role="alert">{{ actionError }}</p>
          <div class="reservation-detail-actions">
            <button v-if="reloadRequired" type="button" class="inventory-secondary" @click="reloadQuotation">Reload quotation</button>
            <button v-else type="submit" :class="review.mode === 'cancel' ? 'inventory-danger' : 'primary-button'" :disabled="saving">
              {{ saving ? 'Saving…' : review.mode === 'cancel' ? 'Confirm cancellation' : 'Record decision' }}
            </button>
            <button type="button" class="inventory-text-button" :disabled="saving" @click="canLeave() && (review = null)">Close review</button>
          </div>
        </form>
      </div>
    </div>
  </main>
</template>

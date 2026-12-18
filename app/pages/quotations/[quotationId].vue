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
  <main class="mx-auto max-w-3xl space-y-5 px-4 py-10">
    <UButton to="/quotations" color="neutral" variant="ghost">Back to quotations</UButton>
    <p v-if="notice" role="status">{{ notice }}</p>
    <p v-if="snapshotError" role="alert" class="text-error">{{ snapshotError }}</p>
    <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading quotation…" />
    <div v-else-if="error" class="space-y-3">
      <p role="alert" class="text-error">Quotation unavailable. Check the reference and your permissions.</p>
      <UButton v-if="selectedRevision !== undefined" variant="outline" @click="viewRevision()">View latest revision</UButton>
    </div>
    <template v-else-if="quote">
      <UCard>
        <template #header>
          <h1 class="text-xl font-semibold">{{ quote.reference }}</h1>
          <p class="text-sm">
            <span class="capitalize">{{ quote.type }}</span> · Revision {{ quote.revision }}
            · <span class="capitalize">{{ quote.status }}</span>
            <template v-if="!quote.isCurrentRevision"> · Earlier revision</template>
          </p>
        </template>
        <dl class="grid gap-4 sm:grid-cols-2">
          <div><dt class="font-medium">Customer</dt><dd>{{ quote.customerName }} · {{ quote.customerReference }}</dd></div>
          <div>
            <dt class="font-medium">{{ quote.vehicleReference ? 'Vehicle' : 'Vehicle requirements' }}</dt>
            <dd class="whitespace-pre-wrap break-words">{{ quote.vehicleReference || quote.vehicleRequirements }}</dd>
          </div>
          <div><dt class="font-medium">Quoted price</dt><dd>LKR {{ formatLkrForDisplay(quote.quotedPriceMinor) }} ({{ quote.priceBasis }})</dd></div>
          <div><dt class="font-medium">Valid through</dt><dd>{{ dateFormatter.format(quote.expiresAt - 1) }} (Sri Lanka date)</dd></div>
          <div v-if="quote.type === 'import'"><dt class="font-medium">Advance</dt><dd>LKR {{ formatLkrForDisplay(quote.advanceMinor) }}</dd></div>
          <div><dt class="font-medium">Down payment</dt><dd>LKR {{ formatLkrForDisplay(quote.downPaymentMinor) }} · {{ quote.downPaymentTiming }}</dd></div>
          <div><dt class="font-medium">Planned final balance</dt><dd>LKR {{ formatLkrForDisplay(quote.finalBalanceMinor) }} · {{ settlementLabels[quote.finalSettlementSource] }}</dd></div>
          <div v-if="quote.warranty"><dt class="font-medium">Warranty</dt><dd class="whitespace-pre-wrap break-words">{{ quote.warranty }}</dd></div>
          <div v-if="quote.deliveryEstimate"><dt class="font-medium">Delivery estimate</dt><dd class="whitespace-pre-wrap break-words">{{ quote.deliveryEstimate }}</dd></div>
          <div v-if="quote.terms" class="sm:col-span-2"><dt class="font-medium">Terms</dt><dd class="whitespace-pre-wrap break-words">{{ quote.terms }}</dd></div>
          <div v-if="quote.decidedAt !== null" class="sm:col-span-2">
            <dt class="font-medium">{{ quote.decision ? decisionLabels[quote.decision] : 'Decision recorded' }} on {{ dateFormatter.format(quote.decidedAt) }}</dt>
            <dd class="whitespace-pre-wrap break-words">{{ quote.decisionReason }}</dd>
          </div>
          <div v-if="quote.snapshotCapturedAt !== null">
            <dt class="font-medium">Document snapshot</dt>
            <dd>Prepared {{ dateFormatter.format(quote.snapshotCapturedAt) }}</dd>
            <a
              v-if="quote.canDownloadPreview"
              :href="`/api/quotations/${quote.id}/preview.pdf?revision=${quote.revision}`"
              class="text-sm text-primary underline"
              download
            >
              Download internal PDF preview
            </a>
          </div>
          <div v-if="quote.cancelledAt !== null">
            <dt class="font-medium">Cancellation</dt>
            <dd>Cancelled {{ dateFormatter.format(quote.cancelledAt) }}</dd>
            <dd v-if="quote.cancellationReason" class="whitespace-pre-wrap break-words">{{ quote.cancellationReason }}</dd>
          </div>
        </dl>
      </UCard>
      <p v-if="quote.canReview && quote.requiresCeoPriceApproval" class="text-sm">CEO approval is required for this local offer price.</p>
      <div v-if="quote.isCurrentRevision && !review" class="flex flex-wrap gap-2">
        <UButton :to="{ path: '/quotations/new', query: { revise: quote.id } }" variant="outline" :disabled="saving">
          {{ quote.status === 'cancelled' || quote.status === 'expired' ? 'Renew quotation' : 'Create revision' }}
        </UButton>
        <UButton v-if="quote.canReview" :disabled="saving" @click="openReview('review')">Review quotation</UButton>
        <UButton v-if="quote.canCancel" color="error" variant="outline" :disabled="saving" @click="openReview('cancel')">
          Cancel quotation
        </UButton>
        <UButton v-if="quote.canPrepareDocument" :loading="saving" :disabled="saving" @click="prepareDocument">
          Prepare quotation document
        </UButton>
      </div>
      <UCard v-if="review">
        <template #header><h2 class="font-semibold">{{ review.mode === 'cancel' ? 'Cancel' : 'Review' }} revision {{ review.revision }}</h2></template>
        <form class="space-y-4" @submit.prevent="submitDecision">
          <fieldset class="space-y-4" :disabled="saving || reloadRequired">
            <UFormField v-if="review.mode === 'review'" label="Decision" required>
              <USelect v-model="review.decision" :items="decisionOptions" placeholder="Select a decision" />
            </UFormField>
            <UFormField label="Reason" required>
              <UTextarea v-model="review.reason" class="w-full" :maxlength="500" required />
            </UFormField>
          </fieldset>
          <p v-if="actionError" role="alert" class="text-error">{{ actionError }}</p>
          <UButton v-if="reloadRequired" type="button" variant="outline" @click="reloadQuotation">Reload quotation</UButton>
          <UButton v-else type="submit" :color="review.mode === 'cancel' ? 'error' : 'primary'" :loading="saving" :disabled="saving">
            {{ review.mode === 'cancel' ? 'Confirm cancellation' : 'Record decision' }}
          </UButton>
        </form>
        <template #footer>
          <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && (review = null)">Close review</UButton>
        </template>
      </UCard>
      <UCard>
        <template #header>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="font-semibold">Revision history</h2>
            <UButton v-if="selectedRevision !== undefined" variant="ghost" :disabled="!!review || saving" @click="viewRevision()">
              View latest revision
            </UButton>
          </div>
        </template>
        <ul class="divide-y divide-default">
          <li v-for="entry in quote.history" :key="entry.revision" class="flex flex-wrap items-center justify-between gap-2 py-3">
            <div>
              <p>Revision {{ entry.revision }} · {{ entry.cancelledAt !== null ? 'Cancelled' : entry.decision ? decisionLabels[entry.decision] : 'Draft' }}</p>
              <p class="text-sm text-muted">{{ dateFormatter.format(entry.createdAt) }}</p>
            </div>
            <UButton v-if="entry.revision !== quote.revision" variant="outline" :disabled="!!review || saving" @click="viewRevision(entry.revision)">
              View revision {{ entry.revision }}
            </UButton>
            <span v-else class="text-sm text-muted">Viewing</span>
          </li>
        </ul>
        <nav v-if="historyPage > 1 || quote.hasMoreHistory" aria-label="Quotation history pages" class="flex items-center gap-3">
          <UButton variant="outline" :disabled="historyPage === 1 || !!review || saving" @click="historyPage--">Previous</UButton>
          <span>Page {{ historyPage }}</span>
          <UButton variant="outline" :disabled="!quote.hasMoreHistory || historyPage >= 100_000 || !!review || saving" @click="historyPage++">Next</UButton>
        </nav>
      </UCard>
    </template>
  </main>
</template>

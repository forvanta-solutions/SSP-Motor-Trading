<script setup lang="ts">
import { formatLkrMinorUnits } from '../../../shared/money/lkr'
import { businessTimeZone } from '../../../shared/time/colombo'
import { decideQuotationSchema } from '../../../shared/validation/quotation'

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
const review = ref<{ id: string, revision: number, decision: 'approve' | 'reject' | undefined, reason: string } | null>(null)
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

function openReview() {
  if (!quote.value?.canReview) return
  review.value = { id: quote.value.id, revision: quote.value.revision, decision: undefined, reason: '' }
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
  if (!current || !quote.value?.canReview || saving.value || reloadRequired.value) return
  const input = decideQuotationSchema.safeParse({
    revision: current.revision, decision: current.decision, reason: current.reason,
  })
  if (!input.success) {
    actionError.value = 'Select a decision and enter a reason of up to 500 characters.'
    return
  }
  const action = input.data.decision === 'approve' ? 'Approve' : 'Reject'
  if (!window.confirm(`${action} revision ${current.revision} of ${quote.value.reference}?`)) return

  saving.value = true
  actionError.value = ''
  try {
    await $fetch(`/api/quotations/${current.id}/decision`, { method: 'POST', body: input.data, retry: 0 })
    notice.value = input.data.decision === 'approve' ? 'Quotation revision approved.' : 'Quotation revision rejected.'
    await reloadQuotation()
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    reloadRequired.value = true
    actionError.value = code === 401 || code === 403
      ? 'Sign in as CEO or Manager to record this decision.'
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
    <p v-if="status === 'idle' || status === 'pending'" role="status">Loading quotation…</p>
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
          <div><dt class="font-medium">Quoted price</dt><dd>LKR {{ formatLkrMinorUnits(quote.quotedPriceMinor) }} ({{ quote.priceBasis }})</dd></div>
          <div><dt class="font-medium">Valid through</dt><dd>{{ dateFormatter.format(quote.expiresAt - 1) }} (Sri Lanka date)</dd></div>
          <div v-if="quote.type === 'import'"><dt class="font-medium">Advance</dt><dd>LKR {{ formatLkrMinorUnits(quote.advanceMinor) }}</dd></div>
          <div><dt class="font-medium">Down payment</dt><dd>LKR {{ formatLkrMinorUnits(quote.downPaymentMinor) }} · {{ quote.downPaymentTiming }}</dd></div>
          <div><dt class="font-medium">Planned final balance</dt><dd>LKR {{ formatLkrMinorUnits(quote.finalBalanceMinor) }} · {{ settlementLabels[quote.finalSettlementSource] }}</dd></div>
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
          </div>
        </dl>
      </UCard>
      <p v-if="quote.canReview && quote.requiresCeoPriceApproval" class="text-sm">CEO approval is required for this local offer price.</p>
      <div v-if="quote.isCurrentRevision && !review" class="flex flex-wrap gap-2">
        <UButton :to="{ path: '/quotations/new', query: { revise: quote.id } }" variant="outline" :disabled="saving">Create revision</UButton>
        <UButton v-if="quote.canReview" :disabled="saving" @click="openReview">Review quotation</UButton>
        <UButton v-if="quote.canPrepareDocument" :loading="saving" :disabled="saving" @click="prepareDocument">
          Prepare quotation document
        </UButton>
      </div>
      <UCard v-if="review && quote.canReview">
        <template #header><h2 class="font-semibold">Review revision {{ review.revision }}</h2></template>
        <form class="space-y-4" @submit.prevent="submitDecision">
          <fieldset class="space-y-4" :disabled="saving || reloadRequired">
            <UFormField label="Decision" required>
              <USelect v-model="review.decision" :items="decisionOptions" placeholder="Select a decision" />
            </UFormField>
            <UFormField label="Reason" required>
              <UTextarea v-model="review.reason" class="w-full" :maxlength="500" required />
            </UFormField>
          </fieldset>
          <p v-if="actionError" role="alert" class="text-error">{{ actionError }}</p>
          <UButton v-if="reloadRequired" type="button" variant="outline" @click="reloadQuotation">Reload quotation</UButton>
          <UButton v-else type="submit" :loading="saving" :disabled="saving">Record decision</UButton>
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

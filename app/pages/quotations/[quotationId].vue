<script setup lang="ts">
import { formatLkrMinorUnits } from '../../../shared/money/lkr'
import { businessTimeZone } from '../../../shared/time/colombo'
import { decideQuotationSchema } from '../../../shared/validation/quotation'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Quotation details', robots: 'noindex, nofollow' })

const route = useRoute()
const quotationId = computed(() => String(route.params.quotationId))
const { data: quote, status, error, refresh } = await useFetch(() => `/api/quotations/${quotationId.value}` as const, {
  method: 'GET',
  server: false,
})
const review = ref<{ id: string, revision: number, decision: 'approve' | 'reject' | undefined, reason: string } | null>(null)
const saving = ref(false)
const reloadRequired = ref(false)
const actionError = ref('')
const notice = ref('')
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
    <p v-if="status === 'idle' || status === 'pending'" role="status">Loading quotation…</p>
    <p v-else-if="error" role="alert" class="text-error">Quotation unavailable. Check the reference and your permissions.</p>
    <template v-else-if="quote">
      <UCard>
        <template #header>
          <h1 class="text-xl font-semibold">{{ quote.reference }}</h1>
          <p class="text-sm">
            <span class="capitalize">{{ quote.type }}</span> · Revision {{ quote.revision }}
            · {{ quote.decision === 'approve' ? 'Approved' : quote.decision === 'reject' ? 'Rejected' : 'Draft' }}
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
            <dt class="font-medium">Decision recorded {{ dateFormatter.format(quote.decidedAt) }}</dt>
            <dd class="whitespace-pre-wrap break-words">{{ quote.decisionReason }}</dd>
          </div>
        </dl>
      </UCard>
      <p v-if="quote.canReview && quote.requiresCeoPriceApproval" class="text-sm">CEO approval is required for this local offer price.</p>
      <div v-if="!review" class="flex flex-wrap gap-2">
        <UButton :to="{ path: '/quotations/new', query: { revise: quote.id } }" variant="outline">Create revision</UButton>
        <UButton v-if="quote.canReview" @click="openReview">Review quotation</UButton>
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
    </template>
  </main>
</template>

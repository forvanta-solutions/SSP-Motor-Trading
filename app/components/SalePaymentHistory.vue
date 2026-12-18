<script setup lang="ts">
import { formatLkrMinorUnits, formatLkrForDisplay } from '../../shared/money/lkr'
import { formatColomboDateInput } from '../../shared/time/colombo'
import type { SalePaymentHistoryPage, SalePaymentHistoryRow } from '../../shared/types/sale-payment-history'
import { decideSalePaymentSchema } from '../../shared/validation/sale-payment'

const props = defineProps<{
  saleId: string
  canRecord: boolean
  canVerify: boolean
  finalSettlementSource: 'customer' | 'finance_company' | 'both'
}>()
const emit = defineEmits<{ reload: [], decisionSaved: [] }>()
const page = ref(1)
const recording = ref(false)
const paymentPanel = ref<{ reference: string, kind: 'refund' | 'correction' } | null>(null)
const notice = ref('')
const review = ref<{ payment: SalePaymentHistoryRow, decision: 'verify' | 'reject', reason: string, chequeClearedDate: string } | null>(null)
const today = formatColomboDateInput(Date.now())
const requiresClearance = computed(() => review.value?.decision === 'verify' && review.value.payment.method === 'cheque')
const deciding = ref(false)
const reloadRequired = ref(false)
const decisionError = ref('')
const { data, status, error, refresh } = await useFetch<SalePaymentHistoryPage>(
  () => `/api/sales/${props.saleId}/payments` as const,
  { key: `sale-payment-history:${props.saleId}`, method: 'GET', query: { page }, server: false },
)
const stageLabels = { advance: 'Advance', down_payment: 'Down payment', final_balance: 'Final balance' }
const methodLabels = { cash: 'Cash', bank_transfer: 'Bank transfer', cheque: 'Cheque' }
const statusColors = { pending: 'warning', verified: 'success', rejected: 'error' } as const

function canLeaveReview() {
  const hasChanges = review.value?.reason.trim() || review.value?.chequeClearedDate
  return !deciding.value && (!hasChanges || window.confirm('Discard the unsaved payment decision?'))
}

onBeforeRouteLeave(canLeaveReview)

function openReview(payment: SalePaymentHistoryRow, decision: 'verify' | 'reject') {
  if (!payment.canDecide || (decision === 'verify' && !props.canVerify) || recording.value || review.value) return
  review.value = { payment, decision, reason: '', chequeClearedDate: '' }
  notice.value = ''
}

function closeReview() {
  review.value = null
  reloadRequired.value = false
  decisionError.value = ''
}

async function submitReview() {
  const current = review.value
  if (!current || deciding.value || reloadRequired.value) return
  const clearanceDate = requiresClearance.value ? current.chequeClearedDate : undefined
  if (requiresClearance.value && (!clearanceDate || clearanceDate < formatColomboDateInput(current.payment.paidAt) || clearanceDate > today)) {
    decisionError.value = 'Enter a cheque clearance date from the payment date through today in Sri Lanka.'
    return
  }
  const input = decideSalePaymentSchema.safeParse({ decision: current.decision, reason: current.reason, chequeClearedDate: clearanceDate })
  if (!input.success) {
    decisionError.value = 'Enter a reason of up to 500 characters.'
    return
  }
  const verb = input.data.decision === 'verify' ? 'Verify' : 'Reject'
  if (!window.confirm(`${verb} payment ${current.payment.reference} for LKR ${formatLkrMinorUnits(current.payment.amountMinor)}?`)) return

  deciding.value = true
  decisionError.value = ''
  try {
    const result = await $fetch(`/api/sales/${props.saleId}/payments/${current.payment.id}/decision`, {
      method: 'POST', body: input.data, retry: 0,
    })
    notice.value = result.receiptReference
      ? `Payment ${current.payment.reference} verified. Receipt ${result.receiptReference} issued.`
      : `Payment ${current.payment.reference} rejected.`
    closeReview()
    emit('decisionSaved')
    await refresh()
  } catch {
    reloadRequired.value = true
    decisionError.value = 'Reload payment history and check the saved decision before retrying.'
  } finally {
    deciding.value = false
  }
}

async function paymentRecorded(reference: string) {
  recording.value = false
  notice.value = `Payment ${reference} recorded and pending verification.`
  if (page.value === 1) await refresh()
  else page.value = 1
}

function reloadSale() {
  recording.value = false
  closeReview()
  emit('reload')
  if (page.value === 1) void refresh()
  else page.value = 1
}
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">Payment history</h2></template>
    <p v-if="notice" role="status" class="mb-3">{{ notice }}</p>
    <div v-if="canRecord" class="mb-4">
      <SalePaymentForm
        v-if="recording"
        :sale-id="saleId"
        :final-settlement-source="finalSettlementSource"
        @recorded="paymentRecorded"
        @close="recording = false"
        @reload="reloadSale"
      />
      <UButton v-else variant="outline" :disabled="!!review || deciding || !!paymentPanel" @click="recording = true">Record payment</UButton>
    </div>
    <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading payment history…" />
    <div v-else-if="error" class="space-y-2">
      <p role="alert">Payment history could not be loaded.</p>
      <UButton variant="outline" @click="refresh()">Try again</UButton>
    </div>
    <template v-else-if="data">
      <p v-if="!data.payments.length" role="status">No payments on this page.</p>
      <ul v-else class="divide-y divide-default">
        <li v-for="payment in data.payments" :key="`${payment.source}:${payment.id}`" class="flex flex-wrap justify-between gap-3 py-3">
          <div>
            <p class="font-medium">{{ payment.reference }}<template v-if="payment.receiptReference"> · {{ payment.receiptReference }}</template></p>
            <p class="text-sm">{{ stageLabels[payment.stage] }} · {{ payment.payerName || (payment.payer === 'customer' ? 'Customer' : 'Finance company') }} · {{ methodLabels[payment.method] }}</p>
            <p class="text-sm text-muted">{{ formatColomboDateInput(payment.paidAt) }}<template v-if="payment.source === 'import'"> · Transferred from customer import</template></p>
            <p v-if="payment.chequeClearedAt !== null" class="text-sm">Cheque cleared {{ formatColomboDateInput(payment.chequeClearedAt) }}</p>
            <a v-if="payment.hasEvidence" :href="`/api/sales/${saleId}/payments/${payment.id}/evidence`" download class="text-sm text-primary underline">Download payment evidence</a>
          </div>
          <div class="space-y-1">
            <p>LKR {{ formatLkrForDisplay(payment.amountMinor) }}</p>
            <UBadge :color="statusColors[payment.status]" variant="subtle" class="capitalize">{{ payment.status }}</UBadge>
            <div v-if="payment.canDecide" class="flex flex-wrap gap-2">
              <UButton v-if="canVerify" type="button" variant="outline" :disabled="recording || !!review || deciding || !!paymentPanel" @click="openReview(payment, 'verify')">Verify</UButton>
              <UButton type="button" variant="outline" color="error" :disabled="recording || !!review || deciding || !!paymentPanel" @click="openReview(payment, 'reject')">Reject</UButton>
            </div>
            <div v-if="payment.status === 'verified' && payment.receiptReference" class="flex flex-wrap gap-2">
              <UButton type="button" variant="outline" :disabled="recording || !!review || !!paymentPanel" @click="paymentPanel = { reference: payment.reference, kind: 'refund' }">{{ data.canAuthorizeRefund ? 'Refunds' : 'Refund vouchers' }}</UButton>
              <UButton v-if="data.canAuthorizeRefund" type="button" variant="outline" :disabled="recording || !!review || !!paymentPanel" @click="paymentPanel = { reference: payment.reference, kind: 'correction' }">Corrections</UButton>
            </div>
          </div>
        </li>
      </ul>
      <nav v-if="page > 1 || data.hasNextPage" aria-label="Payment history pages" class="mt-3 flex flex-wrap items-center gap-3">
        <UButton variant="outline" :disabled="page === 1 || !!review" @click="page--">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000 || !!review" @click="page++">Next</UButton>
      </nav>
    </template>
    <PaymentRefundPanel
      v-if="paymentPanel?.kind === 'refund'"
      :key="paymentPanel.reference"
      :payment-reference="paymentPanel.reference"
      :can-manage="!!data?.canAuthorizeRefund"
      @close="paymentPanel = null"
      @balance-changed="emit('decisionSaved')"
    />
    <PaymentCorrectionPanel
      v-else-if="paymentPanel?.kind === 'correction'"
      :key="paymentPanel.reference"
      :payment-reference="paymentPanel.reference"
      @close="paymentPanel = null"
      @balance-changed="emit('decisionSaved')"
    />
    <form v-if="review" class="mt-4 space-y-3 border-t border-default pt-4" @submit.prevent="submitReview">
      <h3 class="font-medium">{{ review.decision === 'verify' ? 'Verify' : 'Reject' }} {{ review.payment.reference }}</h3>
      <UFormField v-if="requiresClearance" label="Cheque clearance date" hint="Sri Lanka date" required>
        <UInput v-model="review.chequeClearedDate" type="date" :min="formatColomboDateInput(review.payment.paidAt)" :max="today" :disabled="deciding || reloadRequired" required />
      </UFormField>
      <UFormField label="Decision reason" required>
        <UTextarea v-model="review.reason" class="w-full" :maxlength="500" :disabled="deciding || reloadRequired" required />
      </UFormField>
      <p v-if="decisionError" role="alert" class="text-error">{{ decisionError }}</p>
      <div class="flex flex-wrap gap-2">
        <UButton v-if="reloadRequired" type="button" variant="outline" @click="reloadSale">Reload sale</UButton>
        <UButton v-else type="submit" :color="review.decision === 'verify' ? 'primary' : 'error'" :disabled="deciding || !review.reason.trim()" :loading="deciding">Record decision</UButton>
        <UButton type="button" variant="ghost" :disabled="deciding" @click="canLeaveReview() && closeReview()">Close form</UButton>
      </div>
    </form>
  </UCard>
</template>

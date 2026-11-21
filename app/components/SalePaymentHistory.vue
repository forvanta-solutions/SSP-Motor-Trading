<script setup lang="ts">
import { formatLkrMinorUnits } from '../../shared/money/lkr'
import { formatColomboDateInput } from '../../shared/time/colombo'
import type { SalePaymentHistoryPage } from '../../shared/types/sale-payment-history'

const props = defineProps<{
  saleId: string
  canRecord: boolean
  finalSettlementSource: 'customer' | 'finance_company' | 'both'
}>()
const emit = defineEmits<{ reload: [] }>()
const page = ref(1)
const recording = ref(false)
const notice = ref('')
const { data, status, error, refresh } = await useFetch<SalePaymentHistoryPage>(
  () => `/api/sales/${props.saleId}/payments` as const,
  { method: 'GET', query: { page }, server: false },
)
const stageLabels = { advance: 'Advance', down_payment: 'Down payment', final_balance: 'Final balance' }
const methodLabels = { cash: 'Cash', bank_transfer: 'Bank transfer', cheque: 'Cheque' }
const statusColors = { pending: 'warning', verified: 'success', rejected: 'error' } as const

async function paymentRecorded(reference: string) {
  recording.value = false
  notice.value = `Payment ${reference} recorded and pending verification.`
  if (page.value === 1) await refresh()
  else page.value = 1
}

function reloadSale() {
  recording.value = false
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
      <SaleCashPaymentForm
        v-if="recording"
        :sale-id="saleId"
        :final-settlement-source="finalSettlementSource"
        @recorded="paymentRecorded"
        @close="recording = false"
        @reload="reloadSale"
      />
      <UButton v-else variant="outline" @click="recording = true">Record cash payment</UButton>
    </div>
    <p v-if="status === 'idle' || status === 'pending'" role="status">Loading payment history…</p>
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
          </div>
          <div class="space-y-1">
            <p>LKR {{ formatLkrMinorUnits(payment.amountMinor) }}</p>
            <UBadge :color="statusColors[payment.status]" variant="subtle" class="capitalize">{{ payment.status }}</UBadge>
          </div>
        </li>
      </ul>
      <nav v-if="page > 1 || data.hasNextPage" aria-label="Payment history pages" class="mt-3 flex flex-wrap items-center gap-3">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</UButton>
      </nav>
    </template>
  </UCard>
</template>

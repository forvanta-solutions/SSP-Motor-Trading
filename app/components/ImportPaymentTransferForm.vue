<script setup lang="ts">
import { formatLkrForDisplay } from '../../shared/money/lkr'
import { formatColomboDateInput } from '../../shared/time/colombo'
import { approveImportPaymentTransferSchema } from '../../shared/validation/sale'

const props = defineProps<{ saleId: string, version: number, remainingAdvanceMinor: number, remainingDownPaymentMinor: number }>()
const emit = defineEmits<{ close: [], reload: [], transferred: [] }>()
const page = ref(1)
const selected = ref<string[]>([])
const reason = ref('')
const saving = ref(false)
const needsReload = ref(false)
const errorMessage = ref('')
const { data, status, error, refresh } = await useFetch(
  () => `/api/sales/${props.saleId}/import-payment-transfer` as const,
  { method: 'GET', query: { page }, server: false },
)
const stageLabels = { advance: 'Advance', down_payment: 'Down payment' }
const selectedTotals = computed(() => (data.value?.payments ?? [])
  .filter(payment => selected.value.includes(payment.id))
  .reduce((totals, payment) => {
    totals[payment.stage] += payment.netAmountMinor
    return totals
  }, { advance: 0, down_payment: 0 }))

function canLeave() {
  return !saving.value && (!(selected.value.length || reason.value.trim()) || window.confirm('Discard the unsaved payment selection?'))
}

onBeforeRouteLeave(canLeave)

function changePage(next: number) {
  if (selected.value.length || saving.value) return
  page.value = next
}

async function submit() {
  if (saving.value || needsReload.value) return
  const input = approveImportPaymentTransferSchema.safeParse({ version: props.version, paymentIds: selected.value, reason: reason.value })
  if (!input.success || selectedTotals.value.advance > props.remainingAdvanceMinor || selectedTotals.value.down_payment > props.remainingDownPaymentMinor) {
    errorMessage.value = 'Select verified payments within each remaining stage amount and enter a reason.'
    return
  }
  if (!window.confirm(`Transfer ${input.data.paymentIds.length} verified import payment(s) to this sale?`)) return

  saving.value = true
  errorMessage.value = ''
  try {
    await $fetch(`/api/sales/${props.saleId}/import-payment-transfer`, { method: 'POST', body: input.data, retry: 0 })
    emit('transferred')
  } catch {
    needsReload.value = true
    errorMessage.value = 'Could not confirm the transfer. Reload the sale and check its transferred payments before trying again.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">Transfer verified import payments</h2></template>
    <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading eligible payments…" />
    <div v-else-if="error" class="space-y-2">
      <p role="alert">Could not load eligible payments.</p>
      <UButton variant="outline" @click="refresh()">Try again</UButton>
    </div>
    <form v-else-if="data" class="space-y-4" @submit.prevent="submit">
      <p v-if="!data.payments.length">No eligible payments on this page.</p>
      <fieldset v-else class="space-y-3" :disabled="saving || needsReload">
        <legend class="mb-2">Eligible original payments</legend>
        <label v-for="payment in data.payments" :key="payment.id" class="flex items-start gap-2">
          <input v-model="selected" type="checkbox" :value="payment.id">
          <span>
            {{ stageLabels[payment.stage] }} · {{ payment.reference }} · {{ payment.receiptReference }} · LKR {{ formatLkrForDisplay(payment.amountMinor) }}
            <template v-if="payment.netAmountMinor !== payment.amountMinor"> · LKR {{ formatLkrForDisplay(payment.netAmountMinor) }} net</template>
            · {{ formatColomboDateInput(payment.paidAt) }}
          </span>
        </label>
        <p>Advance selected LKR {{ formatLkrForDisplay(selectedTotals.advance) }} of LKR {{ formatLkrForDisplay(remainingAdvanceMinor) }} remaining.</p>
        <p v-if="data.payments.some(payment => payment.stage === 'down_payment')">Down payment selected LKR {{ formatLkrForDisplay(selectedTotals.down_payment) }} of LKR {{ formatLkrForDisplay(remainingDownPaymentMinor) }} remaining.</p>
        <UFormField label="Approval reason" required>
          <UTextarea v-model="reason" class="w-full" :maxlength="500" required />
        </UFormField>
      </fieldset>
      <nav v-if="page > 1 || data.hasNextPage" aria-label="Eligible payment pages" class="flex items-center gap-3">
        <UButton type="button" variant="outline" :disabled="page === 1 || !!selected.length || saving" @click="changePage(page - 1)">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton type="button" variant="outline" :disabled="!data.hasNextPage || page >= 100_000 || !!selected.length || saving" @click="changePage(page + 1)">Next</UButton>
      </nav>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      <UButton v-if="needsReload" type="button" variant="outline" @click="emit('reload')">Reload sale</UButton>
      <UButton v-else-if="data.payments.length" type="submit" :loading="saving" :disabled="saving || !selected.length">Approve transfer</UButton>
    </form>
    <template #footer>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close form</UButton>
    </template>
  </UCard>
</template>

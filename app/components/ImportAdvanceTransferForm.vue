<script setup lang="ts">
import { formatLkrMinorUnits } from '../../shared/money/lkr'
import { formatColomboDateInput } from '../../shared/time/colombo'
import { approveImportPaymentTransferSchema } from '../../shared/validation/sale'

const props = defineProps<{ saleId: string, version: number, remainingMinor: number }>()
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
const selectedMinor = computed(() => (data.value?.payments ?? [])
  .filter(payment => selected.value.includes(payment.id))
  .reduce((total, payment) => total + payment.netAmountMinor, 0))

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
  if (!input.success || selectedMinor.value > props.remainingMinor) {
    errorMessage.value = 'Select verified advances within the remaining amount and enter a reason.'
    return
  }
  if (!window.confirm(`Transfer LKR ${formatLkrMinorUnits(selectedMinor.value)} of verified advances to this sale?`)) return

  saving.value = true
  errorMessage.value = ''
  try {
    await $fetch(`/api/sales/${props.saleId}/import-payment-transfer`, { method: 'POST', body: input.data, retry: 0 })
    emit('transferred')
  } catch {
    needsReload.value = true
    errorMessage.value = 'Could not confirm the transfer. Reload the sale and check its transferred advance before trying again.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">Transfer verified import advances</h2></template>
    <p v-if="status === 'idle' || status === 'pending'" role="status">Loading eligible payments…</p>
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
            {{ payment.reference }} · {{ payment.receiptReference }} · LKR {{ formatLkrMinorUnits(payment.amountMinor) }}
            <template v-if="payment.netAmountMinor !== payment.amountMinor"> · LKR {{ formatLkrMinorUnits(payment.netAmountMinor) }} net</template>
            · {{ formatColomboDateInput(payment.paidAt) }}
          </span>
        </label>
        <p>Selected net LKR {{ formatLkrMinorUnits(selectedMinor) }} of LKR {{ formatLkrMinorUnits(remainingMinor) }} remaining to transfer.</p>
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

<script setup lang="ts">
import { formatLkrForDisplay } from '../../shared/money/lkr'
import { formatColomboDateInput } from '../../shared/time/colombo'

const props = defineProps<{ saleId: string }>()
const { data: session } = useNuxtData<{ role: string }>('account-layout-session')
const { data, status, refresh } = await useFetch(
  () => `/api/sales/${props.saleId}/commission` as const,
  { server: false },
)
const page = ref(1)
const { data: payoutHistory, refresh: refreshPayouts } = await useFetch(
  () => `/api/sales/${props.saleId}/commission/payouts` as const,
  { query: { page }, server: false },
)
const method = ref<'cash' | 'bank_transfer' | 'cheque'>('bank_transfer')
const paymentDate = ref(formatColomboDateInput(Date.now()))
const transactionReference = ref('')
const evidence = ref<File | null>(null)
const recording = ref(false)
const reviewPayoutId = ref('')
const payoutDecision = ref<'verify' | 'reject'>('verify')
const payoutReason = ref('')
const reviewingPayout = ref(false)
const hasActivePayout = computed(() => payoutHistory.value?.payouts.some(payout => payout.status !== 'rejected') ?? false)
const decision = ref<'preserve' | 'reject'>('preserve')
const reason = ref('')
const deciding = ref(false)
const approvingPayout = ref(false)
const message = ref('')
const failed = ref(false)

async function decideEntitlement() {
  if (deciding.value || !reason.value.trim()) return
  if (!window.confirm('Record this commission entitlement decision?')) return
  deciding.value = true
  try {
    await $fetch(`/api/sales/${props.saleId}/commission/entitlement`, {
      method: 'POST', body: { decision: decision.value, reason: reason.value.trim() },
    })
    await refresh()
    reason.value = ''
    failed.value = false
    message.value = 'Entitlement decision recorded.'
  }
  catch {
    failed.value = true
    message.value = 'Decision could not be recorded. Reload the sale and check the Representative status.'
  }
  finally {
    deciding.value = false
  }
}

async function approvePayout() {
  if (approvingPayout.value || data.value?.status !== 'earned' || data.value.approvedAmountMinor !== null) return
  if (!window.confirm('Approve the full earned commission for payout?')) return
  approvingPayout.value = true
  try {
    await $fetch(`/api/sales/${props.saleId}/commission/payout-approval`, { method: 'POST' })
    await refresh()
    failed.value = false
    message.value = 'Full commission payout approved.'
  }
  catch {
    failed.value = true
    message.value = 'Approval could not be recorded. Reload the commission and check its eligibility.'
  }
  finally {
    approvingPayout.value = false
  }
}

function selectEvidence(event: Event) {
  evidence.value = (event.target as HTMLInputElement).files?.[0] ?? null
}

async function recordPayout() {
  if (recording.value || !evidence.value || !data.value?.approvedAmountMinor) return
  if (!window.confirm('Record this full commission payout for verification?')) return
  recording.value = true
  try {
    const body = new FormData()
    body.set('details', JSON.stringify({ method: method.value, paymentDate: paymentDate.value,
      transactionReference: transactionReference.value }))
    body.set('evidence', evidence.value)
    const result = await $fetch(`/api/sales/${props.saleId}/commission/payout`, { method: 'POST', body })
    await refreshPayouts()
    evidence.value = null
    transactionReference.value = ''
    failed.value = false
    message.value = `Payout ${result.reference} recorded for verification.`
  }
  catch {
    failed.value = true
    message.value = 'Payout could not be confirmed. Reload the history before retrying.'
  }
  finally {
    recording.value = false
  }
}

async function decidePayout() {
  if (reviewingPayout.value || !reviewPayoutId.value || !payoutReason.value.trim()) return
  if (!window.confirm(`${payoutDecision.value === 'verify' ? 'Verify' : 'Reject'} this payout?`)) return
  reviewingPayout.value = true
  try {
    await $fetch(`/api/sales/${props.saleId}/commission/payouts/${reviewPayoutId.value}/decision`, {
      method: 'POST', body: { decision: payoutDecision.value, reason: payoutReason.value.trim() },
    })
    await refreshPayouts()
    reviewPayoutId.value = ''
    payoutReason.value = ''
    failed.value = false
    message.value = 'Payout decision recorded.'
  }
  catch {
    failed.value = true
    message.value = 'Decision failed. Reload the payout and check its current status.'
  }
  finally {
    reviewingPayout.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">Representative commission</h2></template>
    <SspWheelLoader v-if="status === 'pending'" inline label="Loading commission…" />
    <p v-else-if="status === 'error'" role="alert">
      Commission could not be loaded. <UButton variant="link" @click="refresh()">Retry</UButton>
    </p>
    <div v-else-if="data" class="space-y-1">
      <p>{{ data.representativeName }} · Policy version {{ data.policyVersion }}</p>
      <p class="font-medium">LKR {{ formatLkrForDisplay(data.amountMinor) }}</p>
      <p class="capitalize">{{ data.status.replaceAll('_', ' ') }}</p>
      <p v-if="data.approvedAmountMinor !== null">Approved payout LKR {{ formatLkrForDisplay(data.approvedAmountMinor) }}</p>
      <UButton
        v-if="data.status === 'earned' && data.approvedAmountMinor === null && session?.role === 'ceo'"
        type="button" :loading="approvingPayout" @click="approvePayout">Approve full payout</UButton>
      <form
        v-if="data.status === 'inactive_entitlement_pending' && session?.role === 'ceo'"
        class="space-y-3 pt-3" @submit.prevent="decideEntitlement">
        <UFormField label="Entitlement decision">
          <USelect v-model="decision" :items="[{ label: 'Preserve entitlement', value: 'preserve' }, { label: 'Reject entitlement', value: 'reject' }]" />
        </UFormField>
        <UFormField label="Reason" required><UTextarea v-model="reason" :maxlength="500" /></UFormField>
        <UButton type="submit" :disabled="!reason.trim()" :loading="deciding">Record decision</UButton>
      </form>
      <form
        v-if="data.status === 'earned' && data.approvedAmountMinor && page === 1 && payoutHistory && !hasActivePayout
        && (session?.role === 'ceo' || session?.role === 'manager')"
        class="space-y-3 pt-3" @submit.prevent="recordPayout">
        <UFormField label="Payout method"><USelect
          v-model="method" :items="[
          { label: 'Cash', value: 'cash' }, { label: 'Bank transfer', value: 'bank_transfer' },
          { label: 'Cheque', value: 'cheque' },
        ]" /></UFormField>
        <UFormField label="Payment date in Sri Lanka" required><UInput v-model="paymentDate" type="date" /></UFormField>
        <UFormField label="Transaction reference"><UInput v-model="transactionReference" /></UFormField>
        <UFormField label="Private PDF evidence" required>
          <input type="file" accept="application/pdf" @change="selectEvidence">
        </UFormField>
        <UButton type="submit" :disabled="!evidence || !paymentDate" :loading="recording">Record full payout</UButton>
      </form>
      <div v-if="payoutHistory?.payouts.length" class="space-y-3 pt-3">
        <h3 class="font-medium">Payout history</h3>
        <div v-for="payout in payoutHistory.payouts" :key="payout.id" class="space-y-2 border-t border-default pt-2">
          <p>{{ payout.reference }} · LKR {{ formatLkrForDisplay(payout.amountMinor) }} · {{ payout.status }}</p>
          <UButton
            v-if="session?.role === 'ceo' || session?.role === 'manager'"
            :to="`/api/sales/${saleId}/commission/payouts/${payout.id}/evidence`" target="_blank" variant="link">
            View evidence
          </UButton>
          <UButton
            v-if="payout.status === 'pending' && payout.canVerify && (session?.role === 'ceo' || session?.role === 'manager')"
            type="button" variant="outline" @click="reviewPayoutId = payout.id">Review payout</UButton>
          <SaleCommissionRecoveries
            v-if="payout.status === 'verified' && (session?.role === 'ceo' || session?.role === 'manager')" :sale-id="saleId" :payout-id="payout.id"
            :payout-amount-minor="payout.amountMinor" :status="payout.status" />
        </div>
        <div class="flex gap-2">
          <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
          <UButton variant="outline" :disabled="!payoutHistory.hasNextPage" @click="page++">Next</UButton>
        </div>
      </div>
      <form v-if="reviewPayoutId" class="space-y-3 pt-3" @submit.prevent="decidePayout">
        <UFormField label="Decision"><USelect
          v-model="payoutDecision" :items="[
          { label: 'Verify', value: 'verify' }, { label: 'Reject', value: 'reject' },
        ]" /></UFormField>
        <UFormField label="Reason" required><UTextarea v-model="payoutReason" :maxlength="500" /></UFormField>
        <UButton type="submit" :disabled="!payoutReason.trim()" :loading="reviewingPayout">Save payout decision</UButton>
      </form>
      <p v-if="message" :role="failed ? 'alert' : 'status'">{{ message }}</p>
    </div>
  </UCard>
</template>

<script setup lang="ts">
import { formatLkrMinorUnits, parseLkrMinorUnits } from '../../shared/money/lkr'
import { formatColomboDateInput } from '../../shared/time/colombo'

const props = defineProps<{ recoveryId: string, authorizedMinor: number }>()
const { data: session } = useNuxtData<{ role: string }>('account-layout-session')
const page = ref(1)
const { data, refresh } = await useFetch(
  () => `/api/commissions/recoveries/${props.recoveryId}/repayments` as const,
  { query: { page }, server: false },
)
const amount = ref('')
const method = ref<'cash' | 'bank_transfer' | 'cheque'>('bank_transfer')
const receivedDate = ref(formatColomboDateInput(Date.now()))
const chequeClearedDate = ref('')
const transactionReference = ref('')
const evidence = ref<File | null>(null)
const saving = ref(false)
const reviewId = ref('')
const decision = ref<'verify' | 'reject'>('verify')
const reason = ref('')
const reviewing = ref(false)
const message = ref('')
const failed = ref(false)
const available = computed(() => props.authorizedMinor - (data.value?.allocatedMinor ?? 0))

function selectEvidence(event: Event) {
  evidence.value = (event.target as HTMLInputElement).files?.[0] ?? null
}

async function record() {
  const amountMinor = parseLkrMinorUnits(amount.value)
  if (saving.value || !data.value || !evidence.value || !amountMinor || amountMinor > available.value) return
  if (!window.confirm('Record this Representative repayment for CEO verification?')) return
  saving.value = true
  try {
    const body = new FormData()
    body.set('details', JSON.stringify({ amountMinor, method: method.value,
      receivedDate: receivedDate.value, chequeClearedDate: method.value === 'cheque' ? chequeClearedDate.value : null,
      transactionReference: transactionReference.value }))
    body.set('evidence', evidence.value)
    await $fetch(`/api/commissions/recoveries/${props.recoveryId}/repayments`, { method: 'POST', body })
    await refresh()
    amount.value = ''
    transactionReference.value = ''
    evidence.value = null
    failed.value = false
    message.value = 'Repayment recorded. It does not reduce the recovery until verified.'
  } catch {
    failed.value = true
    message.value = 'Repayment could not be confirmed. Reload the history before retrying.'
  } finally {
    saving.value = false
  }
}

async function review() {
  if (reviewing.value || !reviewId.value || !reason.value.trim()) return
  if (!window.confirm(`${decision.value === 'verify' ? 'Verify' : 'Reject'} this Representative repayment?`)) return
  reviewing.value = true
  try {
    await $fetch(`/api/commissions/recoveries/${props.recoveryId}/repayments/${reviewId.value}/decision`, {
      method: 'POST', body: { decision: decision.value, reason: reason.value.trim() },
    })
    await refresh()
    reviewId.value = ''
    reason.value = ''
    failed.value = false
    message.value = 'Repayment decision recorded.'
  } catch {
    failed.value = true
    message.value = 'Decision failed. Reload the repayment and check its status or cheque clearance.'
  } finally {
    reviewing.value = false
  }
}
</script>

<template>
  <div class="space-y-2 border-l border-default pl-3">
    <p v-if="data" class="text-sm">
      Verified repayment: LKR {{ formatLkrMinorUnits(data.verifiedMinor) }} · Available to record:
      LKR {{ formatLkrMinorUnits(available) }}
    </p>
    <div v-for="repayment in data?.repayments ?? []" :key="repayment.id" class="text-sm">
      LKR {{ formatLkrMinorUnits(repayment.amountMinor) }} · {{ repayment.method.replaceAll('_', ' ') }}
      · {{ repayment.status }}
      <UButton
        :to="`/api/commissions/recoveries/${recoveryId}/repayments/${repayment.id}/evidence`"
        target="_blank" variant="link">View evidence</UButton>
      <UButton
        v-if="session?.role === 'ceo' && repayment.status === 'pending'"
        type="button" variant="outline" @click="reviewId = repayment.id">Review</UButton>
    </div>
    <div v-if="data" class="flex gap-2">
      <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
      <UButton variant="outline" :disabled="!data.hasNextPage" @click="page++">Next</UButton>
    </div>
    <form v-if="session?.role === 'ceo' && data && available > 0" class="space-y-2" @submit.prevent="record">
      <UFormField label="Representative repayment (LKR)" required><UInput v-model="amount" inputmode="decimal" /></UFormField>
      <UFormField label="Method"><USelect
        v-model="method" :items="[
        { label: 'Cash', value: 'cash' }, { label: 'Bank transfer', value: 'bank_transfer' },
        { label: 'Cheque', value: 'cheque' },
      ]" /></UFormField>
      <UFormField label="Received date in Sri Lanka" required><UInput v-model="receivedDate" type="date" /></UFormField>
      <UFormField v-if="method === 'cheque'" label="Cheque cleared date" required>
        <UInput v-model="chequeClearedDate" type="date" />
      </UFormField>
      <UFormField label="Transaction reference"><UInput v-model="transactionReference" /></UFormField>
      <UFormField label="Private PDF evidence" required>
        <input type="file" accept="application/pdf" @change="selectEvidence">
      </UFormField>
      <UButton type="submit" :disabled="!amount || !receivedDate || !evidence" :loading="saving">Record repayment</UButton>
    </form>
    <form v-if="session?.role === 'ceo' && reviewId" class="space-y-2" @submit.prevent="review">
      <UFormField label="Decision"><USelect
        v-model="decision" :items="[
        { label: 'Verify', value: 'verify' }, { label: 'Reject', value: 'reject' },
      ]" /></UFormField>
      <UFormField label="Reason" required><UTextarea v-model="reason" :maxlength="500" /></UFormField>
      <UButton type="submit" :disabled="!reason.trim()" :loading="reviewing">Save decision</UButton>
    </form>
    <p v-if="message" :role="failed ? 'alert' : 'status'">{{ message }}</p>
  </div>
</template>

<script setup lang="ts">
import { parseLkrMinorUnits, formatLkrForDisplay } from '../../shared/money/lkr'

const props = defineProps<{ saleId: string, payoutId: string, payoutAmountMinor: number, status: string }>()
const { data: session } = useNuxtData<{ role: string }>('account-layout-session')
const { data, refresh } = await useFetch(
  () => `/api/sales/${props.saleId}/commission/payouts/${props.payoutId}/recoveries` as const,
  { server: false },
)
const amount = ref('')
const reason = ref('')
const evidence = ref<File | null>(null)
const openedRecoveryId = ref('')
const saving = ref(false)
const message = ref('')
const failed = ref(false)
const total = computed(() => data.value?.recoveries.reduce((sum, row) => sum + row.amountMinor, 0) ?? 0)
const remaining = computed(() => props.payoutAmountMinor - total.value)

function selectEvidence(event: Event) {
  evidence.value = (event.target as HTMLInputElement).files?.[0] ?? null
}

async function authorize() {
  const amountMinor = parseLkrMinorUnits(amount.value)
  if (saving.value || !evidence.value || !amountMinor || amountMinor > remaining.value || !reason.value.trim()) return
  if (!window.confirm('Authorize this commission recovery amount? This action is recorded permanently.')) return
  saving.value = true
  try {
    const body = new FormData()
    body.set('details', JSON.stringify({ amountMinor, reason: reason.value.trim() }))
    body.set('evidence', evidence.value)
    await $fetch(`/api/sales/${props.saleId}/commission/payouts/${props.payoutId}/recovery`, { method: 'POST', body })
    await refresh()
    amount.value = ''
    reason.value = ''
    evidence.value = null
    failed.value = false
    message.value = 'Recovery amount authorized. Record Representative repayments separately.'
  } catch {
    failed.value = true
    message.value = 'Recovery could not be confirmed. Reload the history before retrying.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="space-y-2 pl-3">
    <p v-if="data">CEO-authorized recovery: LKR {{ formatLkrForDisplay(total) }} · Remaining eligible: LKR {{ formatLkrForDisplay(remaining) }}</p>
    <div v-for="row in data?.recoveries ?? []" :key="row.id" class="text-sm">
      LKR {{ formatLkrForDisplay(row.amountMinor) }} · {{ row.reason }}
      <UButton
        :to="`/api/sales/${saleId}/commission/payouts/${payoutId}/recoveries/${row.id}/evidence`"
        target="_blank" variant="link">View evidence</UButton>
      <UButton
        type="button" variant="link"
        @click="openedRecoveryId = openedRecoveryId === row.id ? '' : row.id">
        {{ openedRecoveryId === row.id ? 'Hide repayments' : 'View repayments' }}
      </UButton>
      <CommissionRecoveryRepayments
        v-if="openedRecoveryId === row.id"
        :recovery-id="row.id" :authorized-minor="row.amountMinor" />
    </div>
    <form
      v-if="session?.role === 'ceo' && status === 'verified' && data && remaining > 0"
      class="space-y-2" @submit.prevent="authorize">
      <UFormField label="Recovery amount (LKR)" required><UInput v-model="amount" inputmode="decimal" /></UFormField>
      <UFormField label="Reason" required><UTextarea v-model="reason" :maxlength="500" /></UFormField>
      <UFormField label="Private PDF evidence" required>
        <input type="file" accept="application/pdf" @change="selectEvidence">
      </UFormField>
      <UButton type="submit" :disabled="!amount || !reason.trim() || !evidence" :loading="saving">Authorize recovery</UButton>
    </form>
    <p v-if="message" :role="failed ? 'alert' : 'status'">{{ message }}</p>
  </section>
</template>

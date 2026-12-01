<script setup lang="ts">
import { formatLkrMinorUnits } from '../../shared/money/lkr'

const props = defineProps<{ saleId: string }>()
const { data: session } = useNuxtData<{ role: string }>('account-layout-session')
const { data, status, refresh } = await useFetch(
  () => `/api/sales/${props.saleId}/commission` as const,
  { server: false },
)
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
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">Representative commission</h2></template>
    <p v-if="status === 'pending'" role="status">Loading commission…</p>
    <p v-else-if="status === 'error'" role="alert">
      Commission could not be loaded. <UButton variant="link" @click="refresh()">Retry</UButton>
    </p>
    <div v-else-if="data" class="space-y-1">
      <p>{{ data.representativeName }} · Policy version {{ data.policyVersion }}</p>
      <p class="font-medium">LKR {{ formatLkrMinorUnits(data.amountMinor) }}</p>
      <p class="capitalize">{{ data.status.replaceAll('_', ' ') }}</p>
      <p v-if="data.approvedAmountMinor !== null">Approved payout LKR {{ formatLkrMinorUnits(data.approvedAmountMinor) }}</p>
      <UButton v-if="data.status === 'earned' && data.approvedAmountMinor === null && session?.role === 'ceo'"
        type="button" :loading="approvingPayout" @click="approvePayout">Approve full payout</UButton>
      <form v-if="data.status === 'inactive_entitlement_pending' && session?.role === 'ceo'"
        class="space-y-3 pt-3" @submit.prevent="decideEntitlement">
        <UFormField label="Entitlement decision">
          <USelect v-model="decision" :items="[{ label: 'Preserve entitlement', value: 'preserve' }, { label: 'Reject entitlement', value: 'reject' }]" />
        </UFormField>
        <UFormField label="Reason" required><UTextarea v-model="reason" :maxlength="500" /></UFormField>
        <UButton type="submit" :disabled="!reason.trim()" :loading="deciding">Record decision</UButton>
      </form>
      <p v-if="message" :role="failed ? 'alert' : 'status'">{{ message }}</p>
    </div>
  </UCard>
</template>

<script setup lang="ts">
import { formatLkrMinorUnits } from '../../shared/money/lkr'
import { formatColomboDateInput } from '../../shared/time/colombo'
import { authorizePaymentRefundSchema } from '../../shared/validation/payment-refund'

const props = defineProps<{ paymentReference: string }>()
const emit = defineEmits<{ close: [] }>()
const page = ref(1)
const amount = ref('')
const reason = ref('')
const saving = ref(false)
const reloadRequired = ref(false)
const message = ref('')
const saveError = ref('')
const decisionLabels = { verify: 'Verified', reject: 'Rejected', cancel: 'Cancelled' }
const { data, status, error, refresh } = await useFetch('/api/refunds', {
  method: 'GET', query: { paymentReference: props.paymentReference, page }, server: false,
})

function canLeave() {
  return !saving.value && (!(amount.value.trim() || reason.value.trim()) || window.confirm('Discard the unsaved refund authorization?'))
}

onBeforeRouteLeave(canLeave)

async function authorize() {
  if (saving.value || reloadRequired.value) return
  const body = { submissionId: crypto.randomUUID(), paymentReference: props.paymentReference, amount: amount.value, reason: reason.value }
  const input = authorizePaymentRefundSchema.safeParse(body)
  if (!input.success) {
    saveError.value = 'Enter a positive LKR amount and a reason of up to 500 characters.'
    return
  }
  if (!window.confirm(`Authorize a refund of LKR ${formatLkrMinorUnits(input.data.amountMinor)} against ${props.paymentReference}?`)) return

  saving.value = true
  saveError.value = ''
  message.value = ''
  try {
    const result = await $fetch('/api/refunds', { method: 'POST', body, retry: 0 })
    amount.value = ''
    reason.value = ''
    message.value = `Refund ${result.reference} authorized.`
    if (page.value === 1) await refresh()
    else page.value = 1
  } catch {
    reloadRequired.value = true
    saveError.value = 'Reload the refund history to check whether the request was saved and how much has already been authorized.'
  } finally {
    saving.value = false
  }
}

async function reloadHistory() {
  await refresh()
  if (error.value) return
  reloadRequired.value = false
  saveError.value = ''
}
</script>

<template>
  <section class="mt-4 space-y-4 border-t border-default pt-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="font-medium">Refunds for {{ paymentReference }}</h3>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close refunds</UButton>
    </div>
    <p v-if="message" role="status">{{ message }}</p>
    <p v-if="status === 'idle' || status === 'pending'" role="status">Loading refunds…</p>
    <div v-else-if="error" class="space-y-2">
      <p role="alert">Refund history could not be loaded.</p>
      <UButton type="button" variant="outline" @click="reloadHistory">Try again</UButton>
    </div>
    <template v-else-if="data">
      <p v-if="!data.refunds.length">No refunds on this page.</p>
      <ul v-else class="divide-y divide-default">
        <li v-for="refund in data.refunds" :key="refund.id" class="py-2">
          <p class="font-medium">{{ refund.reference }} · LKR {{ formatLkrMinorUnits(refund.amountMinor) }}</p>
          <p>{{ refund.decision ? decisionLabels[refund.decision] : refund.executedAt !== null ? 'Executed, pending verification' : 'Authorized' }} · {{ formatColomboDateInput(refund.authorizedAt) }}</p>
          <p class="whitespace-pre-wrap break-words">{{ refund.reason }}</p>
          <p v-if="refund.decisionReason" class="whitespace-pre-wrap break-words">{{ refund.decisionReason }}</p>
        </li>
      </ul>
      <nav v-if="page > 1 || data.hasNextPage" aria-label="Refund history pages" class="flex flex-wrap items-center gap-2">
        <UButton variant="outline" :disabled="page === 1 || saving" @click="page--">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000 || saving" @click="page++">Next</UButton>
      </nav>
      <form class="space-y-3" @submit.prevent="authorize">
        <fieldset class="space-y-3" :disabled="saving || reloadRequired">
          <legend class="mb-2 font-medium">Authorize a refund</legend>
          <UFormField label="Refund amount (LKR)" required>
            <UInput v-model="amount" inputmode="decimal" :maxlength="17" required />
          </UFormField>
          <UFormField label="Refund reason" required>
            <UTextarea v-model="reason" class="w-full" :maxlength="500" required />
          </UFormField>
        </fieldset>
        <p v-if="saveError" role="alert" class="text-error">{{ saveError }}</p>
        <UButton v-if="reloadRequired" type="button" variant="outline" @click="reloadHistory">Reload refund history</UButton>
        <UButton v-else type="submit" :loading="saving" :disabled="saving">Authorize refund</UButton>
      </form>
    </template>
  </section>
</template>

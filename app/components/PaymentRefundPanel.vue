<script setup lang="ts">
import { formatLkrMinorUnits, formatLkrForDisplay } from '../../shared/money/lkr'
import { formatColomboDateInput } from '../../shared/time/colombo'
import { authorizePaymentRefundSchema } from '../../shared/validation/payment-refund'

const props = defineProps<{ paymentReference: string, canManage: boolean }>()
const emit = defineEmits<{ close: [], balanceChanged: [] }>()
const page = ref(1)
const amount = ref('')
const reason = ref('')
const saving = ref(false)
const reloadRequired = ref(false)
const message = ref('')
const saveError = ref('')
type RefundAction = 'execute' | 'cancel' | 'verify' | 'reject'
const activeAction = ref<{ id: string, reference: string, authorizedAt: number, action: RefundAction } | null>(null)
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
  activeAction.value = null
  emit('balanceChanged')
  reloadRequired.value = false
  saveError.value = ''
}

function openAction(refund: { id: string, reference: string, authorizedAt: number }, action: RefundAction) {
  if (saving.value || reloadRequired.value || activeAction.value || !canLeave()) return
  amount.value = ''
  reason.value = ''
  message.value = ''
  saveError.value = ''
  activeAction.value = { id: refund.id, reference: refund.reference, authorizedAt: refund.authorizedAt, action }
}

async function actionSaved(result: string, affectsBalance: boolean) {
  activeAction.value = null
  message.value = result
  if (affectsBalance) emit('balanceChanged')
  await refresh()
}
</script>

<template>
  <section class="mt-4 space-y-4 border-t border-default pt-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="font-medium">Refunds for {{ paymentReference }}</h3>
      <UButton type="button" variant="ghost" :disabled="saving || !!activeAction" @click="canLeave() && emit('close')">Close refunds</UButton>
    </div>
    <p v-if="message" role="status">{{ message }}</p>
    <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading refunds…" />
    <div v-else-if="error" class="space-y-2">
      <p role="alert">Refund history could not be loaded.</p>
      <UButton type="button" variant="outline" @click="reloadHistory">Try again</UButton>
    </div>
    <template v-else-if="data">
      <p v-if="!data.refunds.length">No refunds on this page.</p>
      <ul v-else class="divide-y divide-default">
        <li v-for="refund in data.refunds" :key="refund.id" class="py-2">
          <p class="font-medium">{{ refund.reference }} · LKR {{ formatLkrForDisplay(refund.amountMinor) }}</p>
          <p>{{ refund.decision ? decisionLabels[refund.decision] : refund.executedAt !== null ? 'Executed, pending verification' : 'Authorized' }} · {{ formatColomboDateInput(refund.authorizedAt) }}</p>
          <p class="whitespace-pre-wrap break-words">{{ refund.reason }}</p>
          <p v-if="refund.decisionReason" class="whitespace-pre-wrap break-words">{{ refund.decisionReason }}</p>
          <a v-if="refund.decision === 'verify'" :href="`/api/refunds/${refund.id}/voucher.pdf`" download class="text-sm text-primary underline">Download refund voucher preview</a>
          <p v-if="canManage && refund.executedAt !== null" class="text-sm">
            Executed {{ formatColomboDateInput(refund.executedAt) }} ·
            <a :href="`/api/refunds/${refund.id}/evidence`" download class="text-primary underline">Download execution evidence</a>
          </p>
          <div v-if="canManage && !refund.decision" class="mt-2 flex flex-wrap gap-2">
            <template v-if="refund.executedAt === null">
              <UButton type="button" variant="outline" :disabled="saving || reloadRequired || !!activeAction" @click="openAction(refund, 'execute')">Record execution</UButton>
              <UButton type="button" variant="outline" color="error" :disabled="saving || reloadRequired || !!activeAction" @click="openAction(refund, 'cancel')">Cancel refund</UButton>
            </template>
            <template v-else>
              <UButton type="button" variant="outline" :disabled="saving || reloadRequired || !!activeAction" @click="openAction(refund, 'verify')">Verify refund</UButton>
              <UButton type="button" variant="outline" color="error" :disabled="saving || reloadRequired || !!activeAction" @click="openAction(refund, 'reject')">Reject refund</UButton>
            </template>
          </div>
        </li>
      </ul>
      <nav v-if="page > 1 || data.hasNextPage" aria-label="Refund history pages" class="flex flex-wrap items-center gap-2">
        <UButton variant="outline" :disabled="page === 1 || saving || !!activeAction" @click="page--">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000 || saving || !!activeAction" @click="page++">Next</UButton>
      </nav>
      <PaymentRefundActionForm
        v-if="activeAction"
        :refund-id="activeAction.id"
        :reference="activeAction.reference"
        :authorized-at="activeAction.authorizedAt"
        :action="activeAction.action"
        @close="activeAction = null"
        @reload="reloadHistory"
        @saved="actionSaved"
      />
      <form v-else-if="canManage" class="space-y-3" @submit.prevent="authorize">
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

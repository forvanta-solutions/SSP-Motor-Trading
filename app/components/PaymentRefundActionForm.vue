<script setup lang="ts">
import { formatColomboDateInput } from '../../shared/time/colombo'
import { decidePaymentRefundSchema, recordRefundExecutionSchema } from '../../shared/validation/payment-refund'

const props = defineProps<{
  refundId: string
  reference: string
  authorizedAt: number
  action: 'execute' | 'cancel' | 'verify' | 'reject'
}>()
const emit = defineEmits<{ close: [], reload: [], saved: [message: string, affectsBalance: boolean] }>()
const today = formatColomboDateInput(Date.now())
const executionDate = ref(today)
const method = ref<'cash' | 'bank_transfer' | 'cheque'>('bank_transfer')
const transactionReference = ref('')
const reason = ref('')
const evidence = shallowRef<File | null>(null)
const saving = ref(false)
const reloadRequired = ref(false)
const error = ref('')
const actionLabels = { execute: 'Record execution for', cancel: 'Cancel', verify: 'Verify', reject: 'Reject' }
const resultLabels = { execute: 'Execution recorded. Verification is pending.', cancel: 'Refund cancelled.', verify: 'Refund verified.', reject: 'Refund rejected.' }
const methodOptions = [
  { label: 'Cash', value: 'cash' }, { label: 'Bank transfer', value: 'bank_transfer' }, { label: 'Cheque', value: 'cheque' },
]

function selectEvidence(event: Event) {
  const input = event.currentTarget
  if (!(input instanceof HTMLInputElement)) return
  const file = input.files?.[0]
  evidence.value = null
  error.value = ''
  if (!file) return
  if (!file.name.toLowerCase().endsWith('.pdf') || file.size === 0 || file.size > 5_000_000) {
    input.value = ''
    error.value = 'Choose a PDF up to 5 MB.'
    return
  }
  evidence.value = file
}

function canLeave() {
  const dirty = evidence.value || transactionReference.value.trim() || reason.value.trim()
    || executionDate.value !== today || method.value !== 'bank_transfer'
  return !saving.value && (!dirty || window.confirm('Discard the unsaved refund details?'))
}

onBeforeRouteLeave(canLeave)

function executionBody() {
  const input = recordRefundExecutionSchema.safeParse({ method: method.value, executionDate: executionDate.value, transactionReference: transactionReference.value })
  const file = evidence.value
  if (!input.success || !file || executionDate.value < formatColomboDateInput(props.authorizedAt) || executionDate.value > today) {
    error.value = 'Enter an execution date from authorization through today and attach PDF evidence.'
    return null
  }
  const form = new FormData()
  form.append('details', JSON.stringify(input.data))
  form.append('evidence', file.slice(0, file.size, 'application/pdf'), file.name)
  return form
}

async function submit() {
  if (saving.value || reloadRequired.value) return
  const action = props.action
  const execution = action === 'execute' ? executionBody() : null
  const decision = action === 'execute' ? null : decidePaymentRefundSchema.safeParse({ decision: action, reason: reason.value })
  if (action === 'execute' && !execution) return
  if (decision && !decision.success) {
    error.value = 'Enter a decision reason of up to 500 characters.'
    return
  }
  if (!window.confirm(`${actionLabels[action]} refund ${props.reference}?`)) return

  saving.value = true
  error.value = ''
  try {
    if (execution) await $fetch(`/api/refunds/${props.refundId}/execution`, { method: 'POST', body: execution, retry: 0 })
    else if (decision?.success) await $fetch(`/api/refunds/${props.refundId}/decision`, { method: 'POST', body: decision.data, retry: 0 })
    emit('saved', resultLabels[action], action === 'verify')
  } catch {
    reloadRequired.value = true
    error.value = 'Reload refund history and check the refund status before retrying.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="space-y-3" @submit.prevent="submit">
    <fieldset class="space-y-3" :disabled="saving || reloadRequired">
      <legend class="mb-2 font-medium">{{ actionLabels[action] }} {{ reference }}</legend>
      <template v-if="action === 'execute'">
        <UFormField label="Refund method" required><USelect v-model="method" :items="methodOptions" /></UFormField>
        <UFormField label="Execution date" hint="Sri Lanka date" required>
          <UInput v-model="executionDate" type="date" :min="formatColomboDateInput(authorizedAt)" :max="today" required />
        </UFormField>
        <UFormField label="Transaction reference"><UInput v-model="transactionReference" :maxlength="150" /></UFormField>
        <UFormField label="Execution evidence PDF" hint="Up to 5 MB" required>
          <input type="file" accept="application/pdf,.pdf" required @change="selectEvidence">
        </UFormField>
      </template>
      <UFormField v-else label="Decision reason" required>
        <UTextarea v-model="reason" class="w-full" :maxlength="500" required />
      </UFormField>
    </fieldset>
    <p v-if="error" role="alert" class="text-error">{{ error }}</p>
    <div class="flex flex-wrap gap-2">
      <UButton v-if="reloadRequired" type="button" variant="outline" @click="emit('reload')">Reload refund history</UButton>
      <UButton v-else type="submit" :loading="saving" :disabled="saving">{{ action === 'execute' ? 'Save execution' : 'Record decision' }}</UButton>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close form</UButton>
    </div>
  </form>
</template>

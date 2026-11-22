<script setup lang="ts">
import { formatColomboDateInput } from '../../shared/time/colombo'
import { createCashSalePaymentSchema, createNonCashSalePaymentSchema } from '../../shared/validation/sale-payment'

const props = defineProps<{ saleId: string, finalSettlementSource: 'customer' | 'finance_company' | 'both' }>()
const emit = defineEmits<{ close: [], reload: [], recorded: [reference: string] }>()
const today = formatColomboDateInput(Date.now())
const stage = ref<'down_payment' | 'final_balance'>('down_payment')
const payer = ref<'customer' | 'finance_company'>('customer')
const payerName = ref('')
const amount = ref('')
const method = ref<'cash' | 'bank_transfer' | 'cheque'>('cash')
const evidence = shallowRef<File | null>(null)
const paymentDate = ref(today)
const backdateReason = ref('')
const transactionReference = ref('')
const notes = ref('')
const saving = ref(false)
const reloadRequired = ref(false)
const errorMessage = ref('')
const stageOptions = [
  { label: 'Down payment', value: 'down_payment' },
  { label: 'Final balance', value: 'final_balance' },
]
const payerOptions: { label: string, value: 'customer' | 'finance_company' }[] = [
  { label: 'Customer', value: 'customer' },
  { label: 'Finance company', value: 'finance_company' },
]
const methodOptions = [
  { label: 'Cash', value: 'cash' },
  { label: 'Bank transfer', value: 'bank_transfer' },
  { label: 'Cheque', value: 'cheque' },
]
const fixedPayer = computed(() => stage.value === 'down_payment' ? 'customer'
  : props.finalSettlementSource === 'both' ? null : props.finalSettlementSource)
const selectedPayer = computed(() => fixedPayer.value ?? payer.value)
watch(selectedPayer, (value) => { if (value !== 'finance_company') payerName.value = '' })
watch(method, (value) => { if (value === 'cash') evidence.value = null })

function selectEvidence(event: Event) {
  const input = event.currentTarget
  if (!(input instanceof HTMLInputElement)) return
  const file = input.files?.[0]
  evidence.value = null
  errorMessage.value = ''
  if (!file) return
  if (!file.name.toLowerCase().endsWith('.pdf') || file.size === 0 || file.size > 5_000_000) {
    input.value = ''
    errorMessage.value = 'Choose a PDF up to 5 MB.'
    return
  }
  evidence.value = file
}

function canLeave() {
  const hasChanges = amount.value || payerName.value || backdateReason.value || transactionReference.value || notes.value
    || paymentDate.value !== today || stage.value !== 'down_payment' || method.value !== 'cash' || evidence.value
  return !saving.value && (!hasChanges || window.confirm('Discard the unsaved payment?'))
}

onBeforeRouteLeave(canLeave)

async function submit() {
  if (saving.value || reloadRequired.value) return
  const body = {
    submissionId: crypto.randomUUID(), method: method.value, stage: stage.value, payer: selectedPayer.value,
    payerName: payerName.value.trim() || null, amount: amount.value, paymentDate: paymentDate.value,
    backdateReason: paymentDate.value < today ? backdateReason.value : null,
    transactionReference: transactionReference.value, notes: notes.value,
  }
  const schema = body.method === 'cash' ? createCashSalePaymentSchema() : createNonCashSalePaymentSchema()
  const input = schema.safeParse(body)
  if (!input.success) {
    errorMessage.value = input.error.issues[0]?.message ?? 'Check the payment details.'
    return
  }
  let upload: FormData | null = null
  if (body.method !== 'cash') {
    const file = evidence.value
    if (!file) {
      errorMessage.value = 'Attach PDF evidence for this payment method.'
      return
    }
    upload = new FormData()
    upload.append('details', JSON.stringify(body))
    upload.append('evidence', file.slice(0, file.size, 'application/pdf'), file.name)
  }

  saving.value = true
  errorMessage.value = ''
  try {
    const result = upload
      ? await $fetch(`/api/sales/${props.saleId}/noncash-payment`, { method: 'POST', body: upload, retry: 0 })
      : await $fetch(`/api/sales/${props.saleId}/cash-payment`, { method: 'POST', body, retry: 0 })
    emit('recorded', result.reference)
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 400 || code === 413 || code === 415) {
      errorMessage.value = 'Check the payment details and choose valid PDF evidence for a bank transfer or cheque.'
    } else {
      reloadRequired.value = true
      errorMessage.value = 'Reload the sale and check payment history before retrying. Check the remaining amount for this stage.'
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="submit">
    <fieldset class="grid gap-4 sm:grid-cols-2" :disabled="saving || reloadRequired">
      <legend class="mb-3 font-medium">Record an installment</legend>
      <UFormField label="Payment stage" required>
        <USelect v-model="stage" :items="stageOptions" />
      </UFormField>
      <UFormField v-if="!fixedPayer" label="Payer" required>
        <USelect v-model="payer" :items="payerOptions" />
      </UFormField>
      <p v-else class="self-end">Payer · {{ fixedPayer === 'customer' ? 'Customer' : 'Finance company' }}</p>
      <UFormField v-if="selectedPayer === 'finance_company'" label="Finance company name" required>
        <UInput v-model="payerName" :maxlength="150" required />
      </UFormField>
      <UFormField label="Amount (LKR)" required>
        <UInput v-model="amount" inputmode="decimal" :maxlength="17" required />
      </UFormField>
      <UFormField label="Payment method" required>
        <USelect v-model="method" :items="methodOptions" />
      </UFormField>
      <UFormField v-if="method !== 'cash'" label="Payment evidence PDF" hint="Up to 5 MB" required>
        <input type="file" accept="application/pdf,.pdf" required @change="selectEvidence">
      </UFormField>
      <UFormField label="Payment date" hint="Sri Lanka date" required>
        <UInput v-model="paymentDate" type="date" :max="today" required />
      </UFormField>
      <UFormField v-if="paymentDate && paymentDate < today" label="Backdate reason" required>
        <UInput v-model="backdateReason" :maxlength="500" required />
      </UFormField>
      <UFormField label="Transaction reference">
        <UInput v-model="transactionReference" :maxlength="150" />
      </UFormField>
      <UFormField label="Notes" class="sm:col-span-2">
        <UTextarea v-model="notes" class="w-full" :maxlength="500" />
      </UFormField>
    </fieldset>
    <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
    <div class="flex flex-wrap gap-2">
      <UButton v-if="reloadRequired" type="button" variant="outline" @click="emit('reload')">Reload sale</UButton>
      <UButton v-else type="submit" :loading="saving" :disabled="saving">Record payment</UButton>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close form</UButton>
    </div>
  </form>
</template>

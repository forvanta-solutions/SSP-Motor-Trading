<script setup lang="ts">
import { formatLkrForDisplay } from '../../shared/money/lkr'
import { formatColomboDateInput } from '../../shared/time/colombo'
import { recordPaymentCorrectionSchema } from '../../shared/validation/payment-correction'

const props = defineProps<{ paymentReference: string }>()
const emit = defineEmits<{ close: [], balanceChanged: [] }>()
const page = ref(1)
const kind = ref<'description' | 'amount' | 'reversal'>('description')
const description = ref('')
const amount = ref('')
const reason = ref('')
const evidence = shallowRef<File | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const saving = ref(false)
const reloadRequired = ref(false)
const saveError = ref('')
const message = ref('')
const kindLabels = { description: 'Description correction', amount: 'Amount reduction', reversal: 'Reversal' }
const kindOptions = [
  { label: kindLabels.description, value: 'description' },
  { label: kindLabels.amount, value: 'amount' },
  { label: kindLabels.reversal, value: 'reversal' },
]
const { data, status, error, refresh } = await useFetch('/api/payment-corrections', {
  method: 'GET', query: { paymentReference: props.paymentReference, page }, server: false,
})

function selectEvidence(event: Event) {
  const input = event.currentTarget
  if (!(input instanceof HTMLInputElement)) return
  const file = input.files?.[0]
  evidence.value = null
  saveError.value = ''
  if (!file) return
  if (!file.name.toLowerCase().endsWith('.pdf') || file.size === 0 || file.size > 5_000_000) {
    input.value = ''
    saveError.value = 'Choose a PDF up to 5 MB.'
    return
  }
  evidence.value = file
}

function canLeave() {
  const dirty = description.value.trim() || amount.value.trim() || reason.value.trim() || evidence.value
  return !saving.value && (!dirty || window.confirm('Discard the unsaved payment correction?'))
}

onBeforeRouteLeave(canLeave)

async function submit() {
  if (saving.value || reloadRequired.value) return
  const common = { submissionId: crypto.randomUUID(), paymentReference: props.paymentReference, reason: reason.value }
  const details = kind.value === 'description'
    ? { ...common, correctedDescription: description.value }
    : { ...common, kind: kind.value, amount: amount.value }
  const file = evidence.value
  if (!recordPaymentCorrectionSchema.safeParse(details).success || !file) {
    saveError.value = 'Enter the correction details and reason, then attach PDF evidence.'
    return
  }
  const action = kind.value
  if (!window.confirm(`Record ${kindLabels[action].toLowerCase()} for ${props.paymentReference}?`)) return

  const form = new FormData()
  form.append('details', JSON.stringify(details))
  form.append('evidence', file.slice(0, file.size, 'application/pdf'), file.name)
  saving.value = true
  saveError.value = ''
  message.value = ''
  try {
    await $fetch('/api/payment-corrections', { method: 'POST', body: form, retry: 0 })
    message.value = 'Payment correction recorded.'
    description.value = ''
    amount.value = ''
    reason.value = ''
    evidence.value = null
    if (fileInput.value) fileInput.value.value = ''
    if (action !== 'description') emit('balanceChanged')
    if (page.value === 1) await refresh()
    else page.value = 1
  } catch {
    reloadRequired.value = true
    saveError.value = 'Reload corrections and check the saved history and available payment amount before retrying.'
  } finally {
    saving.value = false
  }
}

async function reloadCorrections() {
  await refresh()
  if (error.value) return
  reloadRequired.value = false
  saveError.value = ''
  emit('balanceChanged')
}
</script>

<template>
  <section class="mt-4 space-y-4 border-t border-default pt-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="font-medium">Corrections for {{ paymentReference }}</h3>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close corrections</UButton>
    </div>
    <p v-if="message" role="status">{{ message }}</p>
    <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading corrections…" />
    <div v-else-if="error">
      <p role="alert">Corrections could not be loaded.</p>
      <UButton type="button" variant="outline" @click="reloadCorrections">Try again</UButton>
    </div>
    <template v-else-if="data">
      <p v-if="!data.corrections.length">No corrections on this page.</p>
      <ul v-else class="divide-y divide-default">
        <li v-for="correction in data.corrections" :key="correction.id" class="space-y-1 py-2">
          <p class="font-medium">{{ kindLabels[correction.kind] }} · {{ formatColomboDateInput(correction.authorizedAt) }}</p>
          <p v-if="correction.correctedDescription" class="whitespace-pre-wrap break-words">{{ correction.correctedDescription }}</p>
          <p v-if="correction.amountDeltaMinor < 0">LKR {{ formatLkrForDisplay(-correction.amountDeltaMinor) }} deducted</p>
          <p class="whitespace-pre-wrap break-words">{{ correction.reason }}</p>
          <a :href="`/api/payment-corrections/${correction.id}/evidence`" download class="text-sm text-primary underline">Download evidence</a>
        </li>
      </ul>
      <nav v-if="page > 1 || data.hasNextPage" aria-label="Correction history pages" class="flex items-center gap-2">
        <UButton variant="outline" :disabled="page === 1 || saving" @click="page--">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000 || saving" @click="page++">Next</UButton>
      </nav>
      <form class="space-y-3" @submit.prevent="submit">
        <fieldset class="space-y-3" :disabled="saving || reloadRequired">
          <legend class="mb-2 font-medium">Record a correction</legend>
          <UFormField label="Correction type" required><USelect v-model="kind" :items="kindOptions" /></UFormField>
          <UFormField v-if="kind === 'description'" label="Corrected description" required>
            <UTextarea v-model="description" class="w-full" :maxlength="500" required />
          </UFormField>
          <UFormField v-else label="Amount to deduct (LKR)" :hint="kind === 'reversal' ? 'Enter the full remaining net amount.' : undefined" required>
            <UInput v-model="amount" inputmode="decimal" :maxlength="17" required />
          </UFormField>
          <UFormField label="Correction reason" required><UTextarea v-model="reason" class="w-full" :maxlength="500" required /></UFormField>
          <UFormField label="Evidence PDF" hint="Up to 5 MB" required>
            <input ref="fileInput" type="file" accept="application/pdf,.pdf" required @change="selectEvidence">
          </UFormField>
        </fieldset>
        <p v-if="saveError" role="alert" class="text-error">{{ saveError }}</p>
        <UButton v-if="reloadRequired" type="button" variant="outline" @click="reloadCorrections">Reload corrections</UButton>
        <UButton v-else type="submit" :loading="saving" :disabled="saving">Record correction</UButton>
      </form>
    </template>
  </section>
</template>

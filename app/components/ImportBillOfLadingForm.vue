<script setup lang="ts">
import { getColomboBusinessDate } from '../../shared/time/colombo'
import { decideImportBillOfLadingSchema } from '../../shared/validation/vehicle-import'

const props = defineProps<{ importId: string, reference: string, version: number }>()
const emit = defineEmits<{
  close: []
  reload: []
  recorded: [decision: 'approve' | 'reject']
}>()

const { year, month, day } = getColomboBusinessDate(Date.now())
const today = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
const decision = ref<'approve' | 'reject'>()
const decisionDate = ref(today)
const notes = ref('')
const saving = ref(false)
const needsReload = ref(false)
const errorMessage = ref('')
const decisionOptions: { label: string, value: 'approve' | 'reject' }[] = [
  { label: 'Approve', value: 'approve' },
  { label: 'Reject', value: 'reject' },
]

function canLeave() {
  if (saving.value) return false
  const dirty = decision.value !== undefined || decisionDate.value !== today || notes.value.trim() !== ''
  return !dirty || window.confirm('Discard the unsaved Bill of Lading decision?')
}

onBeforeRouteLeave(canLeave)

async function submit() {
  if (saving.value || needsReload.value) return

  const input = decideImportBillOfLadingSchema.safeParse({
    version: props.version,
    decision: decision.value,
    decisionDate: decisionDate.value,
    notes: notes.value,
  })
  if (!input.success || decisionDate.value > today) {
    errorMessage.value = 'Select a decision, check the date, and keep notes within 500 characters.'
    return
  }
  const action = input.data.decision === 'approve' ? 'Approve' : 'Reject'
  if (!window.confirm(`${action} the Bill of Lading for ${props.reference}?`)) return

  saving.value = true
  errorMessage.value = ''
  try {
    const result = await $fetch(`/api/imports/${props.importId}/bill-of-lading`, {
      method: 'POST',
      body: input.data,
      retry: 0,
    })
    emit('recorded', result.decision)
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 400) {
      errorMessage.value = 'Check the decision date and notes.'
    } else if (code === 401 || code === 403) {
      errorMessage.value = 'Sign in as CEO to record a Bill of Lading decision.'
    } else {
      needsReload.value = true
      errorMessage.value = code === 409
        ? 'Reload the import and confirm the decision date is on or after the purchase date.'
        : 'Could not confirm the decision. Reload imports and check the approval status before retrying.'
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Review Bill of Lading for {{ reference }}</h2>
    </template>
    <form class="space-y-4" @submit.prevent="submit">
      <fieldset class="space-y-4" :disabled="saving || needsReload">
        <UFormField label="Decision" required>
          <USelect v-model="decision" :items="decisionOptions" placeholder="Select a decision" />
        </UFormField>
        <UFormField label="Decision date" hint="Sri Lanka date" required>
          <UInput v-model="decisionDate" type="date" :max="today" required />
        </UFormField>
        <UFormField label="Notes">
          <UTextarea v-model="notes" class="w-full" :maxlength="500" />
        </UFormField>
      </fieldset>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      <UButton v-if="needsReload" type="button" variant="outline" @click="emit('reload')">Reload imports</UButton>
      <UButton v-else type="submit" :loading="saving" :disabled="saving">Record decision</UButton>
    </form>
    <template #footer>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close review</UButton>
    </template>
  </UCard>
</template>

<script setup lang="ts">
import { formatColomboDateInput } from '../../shared/time/colombo'
import { recordCustomsClearanceSchema, recordSriLankaArrivalSchema } from '../../shared/validation/vehicle-import'

const props = defineProps<{
  importId: string
  reference: string
  version: number
  earliestAt: number
  milestone: 'sri-lanka-arrival' | 'customs-clearance'
}>()
const emit = defineEmits<{ close: [], reload: [], recorded: [] }>()

const today = formatColomboDateInput(Date.now())
const earliestDate = computed(() => formatColomboDateInput(props.earliestAt))
const isArrival = computed(() => props.milestone === 'sri-lanka-arrival')
const milestoneLabel = computed(() => isArrival.value ? 'Sri Lanka arrival' : 'customs clearance')
const precedingMilestone = computed(() => isArrival.value ? 'shipment' : 'Sri Lanka arrival')
const milestoneDate = ref('')
const notes = ref('')
const saving = ref(false)
const needsReload = ref(false)
const errorMessage = ref('')

function canLeave() {
  if (saving.value) return false
  return !(milestoneDate.value || notes.value.trim()) || window.confirm(`Discard the unsaved ${milestoneLabel.value} details?`)
}

onBeforeRouteLeave(canLeave)

async function submit() {
  if (saving.value || needsReload.value) return

  const fields = { version: props.version, notes: notes.value }
  const input = isArrival.value
    ? recordSriLankaArrivalSchema.safeParse({ ...fields, arrivalDate: milestoneDate.value })
    : recordCustomsClearanceSchema.safeParse({ ...fields, clearanceDate: milestoneDate.value })
  if (!input.success || milestoneDate.value < earliestDate.value || milestoneDate.value > today) {
    errorMessage.value = `Enter a date from ${precedingMilestone.value} through today and keep notes within 500 characters.`
    return
  }
  if (!window.confirm(`Record ${milestoneLabel.value} for ${props.reference}?`)) return

  saving.value = true
  errorMessage.value = ''
  try {
    await $fetch(`/api/imports/${props.importId}/${props.milestone}`, {
      method: 'POST',
      body: input.data,
      retry: 0,
    })
    emit('recorded')
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 400) {
      errorMessage.value = 'Check the milestone date and notes.'
    } else if (code === 401 || code === 403) {
      errorMessage.value = `Sign in as CEO or Staff to record ${milestoneLabel.value}.`
    } else {
      needsReload.value = true
      errorMessage.value = code === 409
        ? 'The milestone could not be recorded for this version. Reload imports and check the dates before trying again.'
        : 'Could not confirm the save. Reload imports and check the milestone before trying again.'
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Record {{ milestoneLabel }} for {{ reference }}</h2>
    </template>
    <form class="space-y-4" @submit.prevent="submit">
      <fieldset class="space-y-4" :disabled="saving || needsReload">
        <UFormField :label="isArrival ? 'Actual arrival date' : 'Actual clearance date'" hint="Sri Lanka date" required>
          <UInput v-model="milestoneDate" type="date" :min="earliestDate" :max="today" required />
        </UFormField>
        <UFormField label="Notes">
          <UTextarea v-model="notes" class="w-full" :maxlength="500" />
        </UFormField>
      </fieldset>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      <UButton v-if="needsReload" type="button" variant="outline" @click="emit('reload')">Reload imports</UButton>
      <UButton v-else type="submit" :loading="saving" :disabled="saving">Record {{ milestoneLabel }}</UButton>
    </form>
    <template #footer>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close form</UButton>
    </template>
  </UCard>
</template>

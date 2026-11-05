<script setup lang="ts">
import { formatColomboDateInput } from '../../shared/time/colombo'
import { recordSriLankaArrivalSchema } from '../../shared/validation/vehicle-import'

const props = defineProps<{ importId: string, reference: string, version: number, shippedAt: number }>()
const emit = defineEmits<{ close: [], reload: [], recorded: [] }>()

const today = formatColomboDateInput(Date.now())
const earliestDate = computed(() => formatColomboDateInput(props.shippedAt))
const arrivalDate = ref('')
const notes = ref('')
const saving = ref(false)
const needsReload = ref(false)
const errorMessage = ref('')

function canLeave() {
  if (saving.value) return false
  return !(arrivalDate.value || notes.value.trim()) || window.confirm('Discard the unsaved arrival details?')
}

onBeforeRouteLeave(canLeave)

async function submit() {
  if (saving.value || needsReload.value) return

  const input = recordSriLankaArrivalSchema.safeParse({
    version: props.version,
    arrivalDate: arrivalDate.value,
    notes: notes.value,
  })
  if (!input.success || arrivalDate.value < earliestDate.value || arrivalDate.value > today) {
    errorMessage.value = 'Enter an arrival date from the shipment date through today and keep notes within 500 characters.'
    return
  }
  if (!window.confirm(`Record Sri Lanka arrival for ${props.reference}?`)) return

  saving.value = true
  errorMessage.value = ''
  try {
    await $fetch(`/api/imports/${props.importId}/sri-lanka-arrival`, {
      method: 'POST',
      body: input.data,
      retry: 0,
    })
    emit('recorded')
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 400) {
      errorMessage.value = 'Check the arrival date and notes.'
    } else if (code === 401 || code === 403) {
      errorMessage.value = 'Sign in as CEO or Staff to record arrival.'
    } else {
      needsReload.value = true
      errorMessage.value = code === 409
        ? 'The arrival could not be recorded for this version. Reload imports before trying again.'
        : 'Could not confirm the save. Reload imports and check the arrival date before trying again.'
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Record Sri Lanka arrival for {{ reference }}</h2>
    </template>
    <form class="space-y-4" @submit.prevent="submit">
      <fieldset class="space-y-4" :disabled="saving || needsReload">
        <UFormField label="Actual arrival date" hint="Sri Lanka date" required>
          <UInput v-model="arrivalDate" type="date" :min="earliestDate" :max="today" required />
        </UFormField>
        <UFormField label="Notes">
          <UTextarea v-model="notes" class="w-full" :maxlength="500" />
        </UFormField>
      </fieldset>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      <UButton v-if="needsReload" type="button" variant="outline" @click="emit('reload')">Reload imports</UButton>
      <UButton v-else type="submit" :loading="saving" :disabled="saving">Record arrival</UButton>
    </form>
    <template #footer>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close arrival form</UButton>
    </template>
  </UCard>
</template>

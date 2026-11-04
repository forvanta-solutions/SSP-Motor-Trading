<script setup lang="ts">
import { getColomboBusinessDate } from '../../shared/time/colombo'
import { recordImportShipmentSchema } from '../../shared/validation/vehicle-import'

const props = defineProps<{ importId: string, reference: string, version: number, approvedAt: number }>()
const emit = defineEmits<{ close: [], reload: [], recorded: [] }>()

function dateInputValue(timestamp: number) {
  const { year, month, day } = getColomboBusinessDate(timestamp)
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

const today = dateInputValue(Date.now())
const earliestDate = computed(() => dateInputValue(props.approvedAt))
const methodOptions = [
  { label: 'RoRo', value: 'roro' },
  { label: 'Container', value: 'container' },
] satisfies { label: string, value: 'roro' | 'container' }[]
const method = ref<'roro' | 'container'>()
const shipmentDate = ref('')
const notes = ref('')
const saving = ref(false)
const needsReload = ref(false)
const errorMessage = ref('')

function canLeave() {
  if (saving.value) return false
  const dirty = Boolean(method.value || shipmentDate.value || notes.value.trim())
  return !dirty || window.confirm('Discard the unsaved shipment details?')
}

onBeforeRouteLeave(canLeave)

async function submit() {
  if (saving.value || needsReload.value) return

  const input = recordImportShipmentSchema.safeParse({
    version: props.version,
    method: method.value,
    shipmentDate: shipmentDate.value,
    notes: notes.value,
  })
  if (!input.success || shipmentDate.value < earliestDate.value || shipmentDate.value > today) {
    errorMessage.value = 'Select a shipping method and enter a shipment date between approval and today.'
    return
  }
  if (!window.confirm(`Record the shipment for ${props.reference}?`)) return

  saving.value = true
  errorMessage.value = ''
  try {
    await $fetch(`/api/imports/${props.importId}/shipment`, {
      method: 'POST',
      body: input.data,
      retry: 0,
    })
    emit('recorded')
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 400) {
      errorMessage.value = 'Check the shipping method, shipment date, and notes.'
    } else if (code === 401 || code === 403) {
      errorMessage.value = 'Sign in as CEO or Staff to record shipments.'
    } else {
      needsReload.value = true
      errorMessage.value = code === 409
        ? 'The shipment could not be recorded for this version. Reload imports before trying again.'
        : 'Could not confirm the save. Reload imports and check the shipment before trying again.'
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Record shipment for {{ reference }}</h2>
    </template>
    <form class="space-y-4" @submit.prevent="submit">
      <fieldset class="space-y-4" :disabled="saving || needsReload">
        <UFormField label="Shipping method" required>
          <USelect v-model="method" :items="methodOptions" placeholder="Select a shipping method" />
        </UFormField>
        <UFormField label="Actual shipment date" hint="Sri Lanka date" required>
          <UInput v-model="shipmentDate" type="date" :min="earliestDate" :max="today" required />
        </UFormField>
        <UFormField label="Notes">
          <UTextarea v-model="notes" class="w-full" :maxlength="500" />
        </UFormField>
      </fieldset>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      <UButton v-if="needsReload" type="button" variant="outline" @click="emit('reload')">Reload imports</UButton>
      <UButton v-else type="submit" :loading="saving" :disabled="saving">Record shipment</UButton>
    </form>
    <template #footer>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close shipment form</UButton>
    </template>
  </UCard>
</template>

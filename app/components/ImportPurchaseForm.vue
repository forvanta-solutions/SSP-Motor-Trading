<script setup lang="ts">
import { getColomboBusinessDate } from '../../shared/time/colombo'
import { recordImportPurchaseSchema } from '../../shared/validation/vehicle-import'

const props = defineProps<{
  importId: string
  reference: string
  version: number
  vehicleRequirements: string
}>()
const emit = defineEmits<{
  close: []
  reload: []
  recorded: [vehicleId: string, vehicleReference: string]
}>()

const { data: branches, status: branchStatus, refresh: reloadBranches } = await useFetch('/api/inventory/branches', {
  key: 'vehicle-registration-branches',
  server: false,
})
const branchOptions = computed(() => (branches.value ?? []).map(branch => ({ value: branch.id, label: branch.name })))
const draft = reactive({ purchaseDate: '', branchId: '', make: '', model: '', grade: '', chassis: '', manufactureYear: '' })
const dirty = computed(() => Object.values(draft).some(value => value.trim()))
const saving = ref(false)
const needsReload = ref(false)
const errorMessage = ref('')
const { year, month, day } = getColomboBusinessDate(Date.now())
const today = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`

function canLeave() {
  return !saving.value && (!dirty.value || window.confirm('Discard the unsaved purchase details?'))
}

onBeforeRouteLeave(canLeave)

async function submit() {
  if (saving.value || needsReload.value || branchStatus.value !== 'success') return

  const { purchaseDate, manufactureYear, ...vehicle } = draft
  const input = recordImportPurchaseSchema.safeParse({
    version: props.version,
    purchaseDate,
    vehicle: { ...vehicle, manufactureYear: manufactureYear ? Number(manufactureYear) : null },
  })
  if (!input.success || purchaseDate > today) {
    errorMessage.value = 'Check the purchase date, branch, and vehicle details.'
    return
  }
  if (!window.confirm(`Record the purchase and create incoming inventory for ${props.reference}?`)) return

  saving.value = true
  errorMessage.value = ''
  try {
    const result = await $fetch(`/api/imports/${props.importId}/purchase`, {
      method: 'POST',
      body: input.data,
      retry: 0,
    })
    emit('recorded', result.vehicleId, result.vehicleReference)
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    const message = error instanceof Error && 'statusMessage' in error ? error.statusMessage : undefined
    if (code === 409 && message === 'Chassis already registered') {
      errorMessage.value = 'That chassis number is already registered. Check the vehicle details.'
    } else if (code === 400) {
      errorMessage.value = 'Check the purchase date and vehicle details.'
    } else if (code === 401 || code === 403) {
      errorMessage.value = 'Sign in as CEO or Staff to record a purchase.'
    } else {
      needsReload.value = true
      errorMessage.value = code === 409
        ? 'Reload imports and check the order, branch, and any advance that must be verified by the purchase date.'
        : 'Could not confirm the purchase. Reload imports and check the Purchased list before retrying.'
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Record purchase for {{ reference }}</h2>
    </template>
    <p class="mb-4 whitespace-pre-wrap break-words">{{ vehicleRequirements }}</p>
    <SspWheelLoader v-if="branchStatus === 'idle' || branchStatus === 'pending'" inline label="Loading branches…" />
    <div v-else-if="branchStatus === 'error'" class="space-y-2">
      <p role="alert">Branches could not be loaded.</p>
      <UButton variant="outline" @click="reloadBranches()">Try again</UButton>
    </div>
    <p v-else-if="!branchOptions.length" role="status">No branches are available.</p>
    <form v-else class="space-y-4" @submit.prevent="submit">
      <fieldset class="grid gap-4 sm:grid-cols-2" :disabled="saving || needsReload">
        <UFormField label="Purchase date" hint="Sri Lanka date" required>
          <UInput v-model="draft.purchaseDate" type="date" :max="today" required />
        </UFormField>
        <UFormField label="Branch" required>
          <USelect v-model="draft.branchId" :items="branchOptions" placeholder="Select a branch" />
        </UFormField>
        <UFormField label="Make" required>
          <UInput v-model="draft.make" :maxlength="100" required />
        </UFormField>
        <UFormField label="Model" required>
          <UInput v-model="draft.model" :maxlength="100" required />
        </UFormField>
        <UFormField label="Grade">
          <UInput v-model="draft.grade" :maxlength="100" />
        </UFormField>
        <UFormField label="Chassis number">
          <UInput v-model="draft.chassis" :maxlength="100" />
        </UFormField>
        <UFormField label="Manufacture year">
          <UInput v-model="draft.manufactureYear" inputmode="numeric" :maxlength="4" />
        </UFormField>
      </fieldset>
      <UButton v-if="!needsReload" type="submit" :loading="saving" :disabled="saving">Record purchase</UButton>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      <UButton v-if="needsReload" type="button" variant="outline" @click="emit('reload')">Reload imports</UButton>
    </form>
    <template #footer>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close purchase form</UButton>
    </template>
  </UCard>
</template>

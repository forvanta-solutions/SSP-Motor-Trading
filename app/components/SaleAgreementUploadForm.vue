<script setup lang="ts">
import { formatColomboDateInput } from '../../shared/time/colombo'

const props = defineProps<{ saleId: string, saleVersion: number, previousUploadVersion: number }>()
const emit = defineEmits<{ close: [], reload: [], uploaded: [] }>()
const today = formatColomboDateInput(Date.now())
const signedDate = ref('')
const finalBalanceDueDate = ref('')
const file = shallowRef<File | null>(null)
const uploading = ref(false)
const reloadRequired = ref(false)
const errorMessage = ref('')

function selectFile(event: Event) {
  const input = event.currentTarget
  if (!(input instanceof HTMLInputElement)) return
  const selected = input.files?.[0]
  input.value = ''
  file.value = null
  errorMessage.value = ''
  if (!selected) return
  if (!selected.name.toLowerCase().endsWith('.pdf') || selected.size === 0 || selected.size > 5_000_000) {
    errorMessage.value = 'Choose a PDF up to 5 MB.'
    return
  }
  file.value = selected
}

function canLeave() {
  return !uploading.value && (!(file.value || signedDate.value || finalBalanceDueDate.value) || window.confirm('Discard the unsaved agreement details?'))
}

onBeforeRouteLeave(canLeave)

async function upload() {
  if (uploading.value || reloadRequired.value || !file.value) return
  if (!signedDate.value || signedDate.value > today) {
    errorMessage.value = 'Enter a signing date of today or earlier in Sri Lanka.'
    return
  }
  if (!finalBalanceDueDate.value || finalBalanceDueDate.value < signedDate.value) {
    errorMessage.value = 'Enter the agreed final-balance due date on or after the signing date.'
    return
  }
  if (props.previousUploadVersion > 0 && !window.confirm('Upload a new version of the signed sale agreement?')) return

  uploading.value = true
  errorMessage.value = ''
  try {
    await $fetch(`/api/sales/${props.saleId}/agreement`, {
      method: 'POST',
      query: { saleVersion: props.saleVersion, previousUploadVersion: props.previousUploadVersion, signedDate: signedDate.value, finalBalanceDueDate: finalBalanceDueDate.value },
      headers: { 'Content-Type': 'application/pdf' },
      body: file.value,
      retry: 0,
    })
    emit('uploaded')
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 400 || code === 413 || code === 415) {
      errorMessage.value = 'Check the signing date and choose a PDF up to 5 MB.'
    } else {
      reloadRequired.value = true
      errorMessage.value = 'Could not confirm the upload. Reload the sale and check the agreement version before retrying.'
    }
  } finally {
    uploading.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">Upload signed sale agreement</h2></template>
    <form class="space-y-4" @submit.prevent="upload">
      <fieldset class="space-y-4" :disabled="uploading || reloadRequired">
        <UFormField label="Signing date" hint="Sri Lanka date" required>
          <UInput v-model="signedDate" type="date" :max="today" required />
        </UFormField>
        <UFormField label="Final-balance due date" hint="Enter the date agreed with the customer" required>
          <UInput v-model="finalBalanceDueDate" type="date" :min="signedDate || undefined" required />
        </UFormField>
        <UFormField label="Signed agreement PDF" hint="Up to 5 MB">
          <input type="file" accept="application/pdf,.pdf" @change="selectFile">
        </UFormField>
        <p v-if="file" class="break-all text-sm">{{ file.name }}</p>
      </fieldset>
      <p v-if="errorMessage" class="text-error" role="alert">{{ errorMessage }}</p>
      <UButton v-if="reloadRequired" type="button" variant="outline" @click="emit('reload')">Reload sale</UButton>
      <UButton v-else type="submit" :loading="uploading" :disabled="uploading || !file">Upload agreement</UButton>
    </form>
    <template #footer>
      <UButton type="button" variant="ghost" :disabled="uploading" @click="canLeave() && emit('close')">Close form</UButton>
    </template>
  </UCard>
</template>

<script setup lang="ts">
const props = defineProps<{ saleId: string, requestId: string }>()
const emit = defineEmits<{ close: [], reload: [], uploaded: [] }>()
const file = shallowRef<File | null>(null)
const uploading = ref(false)
const reloadRequired = ref(false)
const errorMessage = ref('')

function selectFile(event: Event) {
  const input = event.currentTarget
  if (!(input instanceof HTMLInputElement)) return
  const selected = input.files?.[0]
  file.value = null
  errorMessage.value = ''
  if (!selected) return
  if (!selected.name.toLowerCase().endsWith('.pdf') || selected.size === 0 || selected.size > 5_000_000) {
    input.value = ''
    errorMessage.value = 'Choose a PDF up to 5 MB.'
    return
  }
  file.value = selected
}

function canLeave() {
  return !uploading.value && (!file.value || window.confirm('Discard the selected agreement PDF?'))
}

onBeforeRouteLeave(canLeave)

async function upload() {
  if (uploading.value || reloadRequired.value || !file.value) return
  uploading.value = true
  errorMessage.value = ''
  try {
    await $fetch(`/api/sales/${props.saleId}/price-revision-evidence`, {
      method: 'POST', query: { requestId: props.requestId },
      headers: { 'Content-Type': 'application/pdf' }, body: file.value, retry: 0,
    })
    emit('uploaded')
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 400 || code === 413 || code === 415) {
      errorMessage.value = 'Choose a valid PDF up to 5 MB.'
    } else {
      reloadRequired.value = true
      errorMessage.value = 'Reload the sale and check the evidence on this request before retrying.'
    }
  } finally {
    uploading.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">Upload price revision agreement</h2></template>
    <form class="space-y-4" @submit.prevent="upload">
      <UFormField label="Customer agreement PDF" hint="Up to 5 MB" required>
        <input type="file" accept="application/pdf,.pdf" :disabled="uploading || reloadRequired" required @change="selectFile">
      </UFormField>
      <p v-if="errorMessage" class="text-error" role="alert">{{ errorMessage }}</p>
      <UButton v-if="reloadRequired" type="button" variant="outline" @click="emit('reload')">Reload sale</UButton>
      <UButton v-else type="submit" :loading="uploading" :disabled="uploading || !file">Upload agreement</UButton>
    </form>
    <template #footer>
      <UButton type="button" variant="ghost" :disabled="uploading" @click="canLeave() && emit('close')">Close form</UButton>
    </template>
  </UCard>
</template>

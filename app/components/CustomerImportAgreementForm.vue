<script setup lang="ts">
const props = defineProps<{
  importId: string
  reference: string
  version: number
  hasSignedAgreement: boolean
}>()
const emit = defineEmits<{ close: [], reload: [], uploaded: [] }>()
const endpoint = computed(() => `/api/imports/${props.importId}/agreement` as const)
const selectedFile = shallowRef<File | null>(null)
const uploading = ref(false)
const needsReload = ref(false)
const errorMessage = ref('')

function selectFile(event: Event) {
  const input = event.currentTarget
  if (!(input instanceof HTMLInputElement)) return

  const file = input.files?.[0]
  input.value = ''
  selectedFile.value = null
  errorMessage.value = ''
  if (!file) return
  if (!file.name.toLowerCase().endsWith('.pdf') || file.size === 0 || file.size > 5_000_000) {
    errorMessage.value = 'Choose a PDF up to 5 MB.'
    return
  }
  selectedFile.value = file
}

function canLeave() {
  return !uploading.value && (!selectedFile.value || window.confirm('Discard the selected agreement file?'))
}

onBeforeRouteLeave(canLeave)

async function upload() {
  const file = selectedFile.value
  if (!file || uploading.value || needsReload.value) return
  if (props.hasSignedAgreement && !window.confirm('Upload a new agreement version?')) return

  uploading.value = true
  errorMessage.value = ''
  try {
    await $fetch(endpoint.value, {
      method: 'POST',
      query: { version: props.version },
      body: file,
      headers: { 'Content-Type': 'application/pdf' },
      retry: 0,
    })
    selectedFile.value = null
    emit('uploaded')
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 400 || code === 413 || code === 415) {
      errorMessage.value = 'Choose a valid PDF up to 5 MB.'
    } else if (code === 401 || code === 403) {
      errorMessage.value = 'Sign in as CEO to upload the signed agreement.'
    } else {
      needsReload.value = true
      selectedFile.value = null
      errorMessage.value = 'Could not confirm the upload. Reload the draft and check the latest agreement before retrying.'
    }
  } finally {
    uploading.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Signed import agreement for {{ reference }}</h2>
    </template>
    <form class="space-y-4" @submit.prevent="upload">
      <UFormField label="Choose signed agreement" hint="PDF up to 5 MB">
        <input type="file" accept="application/pdf,.pdf" :disabled="uploading || needsReload" @change="selectFile">
      </UFormField>
      <p v-if="selectedFile" class="break-all text-sm">{{ selectedFile.name }}</p>
      <p v-if="errorMessage" class="text-error" role="alert">{{ errorMessage }}</p>
      <UButton v-if="needsReload" type="button" variant="outline" @click="emit('reload')">Reload drafts</UButton>
      <UButton v-else type="submit" :loading="uploading" :disabled="uploading || !selectedFile">Upload agreement</UButton>
    </form>
    <template #footer>
      <UButton type="button" variant="ghost" :disabled="uploading" @click="canLeave() && emit('close')">Close agreement form</UButton>
    </template>
  </UCard>
</template>

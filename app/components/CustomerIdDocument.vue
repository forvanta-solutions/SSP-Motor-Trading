<script setup lang="ts">
const props = defineProps<{ customerId: string, canDownload: boolean }>()
const endpoint = computed(() => `/api/customers/${encodeURIComponent(props.customerId)}/id-document` as const)
const selectedFile = shallowRef<File | null>(null)
const uploading = ref(false)
const message = ref('')
const errorMessage = ref('')

function selectFile(event: Event) {
  const input = event.currentTarget
  if (!(input instanceof HTMLInputElement)) return

  selectedFile.value = null
  message.value = ''
  errorMessage.value = ''
  const file = input.files?.[0]
  input.value = ''
  if (!file) return

  if (!file.name.toLowerCase().endsWith('.pdf') || file.size === 0 || file.size > 5_000_000) {
    errorMessage.value = 'Choose a PDF up to 5 MB.'
    return
  }

  selectedFile.value = file
}

async function submitDocument() {
  const file = selectedFile.value
  if (!file || uploading.value) return

  uploading.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    await $fetch(endpoint.value, {
      method: 'POST',
      body: file,
      headers: { 'Content-Type': 'application/pdf' },
      retry: 0,
    })
    selectedFile.value = null
    message.value = 'ID document submitted.'
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 400 || code === 413 || code === 415) {
      errorMessage.value = 'Choose a valid PDF up to 5 MB.'
    } else {
      selectedFile.value = null
      errorMessage.value = 'Could not confirm submission. Ask a CEO or Manager to check the current document before retrying.'
    }
  } finally {
    uploading.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Customer ID document</h2>
    </template>
    <form class="space-y-4" @submit.prevent="submitDocument">
      <UFormField label="Choose ID document" hint="PDF up to 5 MB">
        <input type="file" accept="application/pdf,.pdf" :disabled="uploading" @change="selectFile">
      </UFormField>
      <p v-if="selectedFile" class="break-all text-sm">{{ selectedFile.name }}</p>
      <div class="flex flex-wrap gap-2">
        <UButton type="submit" :loading="uploading" :disabled="uploading || !selectedFile">Submit document</UButton>
        <a v-if="canDownload" :href="endpoint" download class="self-center text-primary underline">Download latest ID document</a>
      </div>
      <p v-if="message" role="status">{{ message }}</p>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
    </form>
  </UCard>
</template>

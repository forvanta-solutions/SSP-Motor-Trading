<script setup lang="ts">
const props = defineProps<{
  vehicleId: string
  version: number
  hasSheet: boolean
  canUpload: boolean
}>()
const emit = defineEmits<{ saved: [] }>()
const endpoint = computed(() => `/api/inventory/vehicles/${encodeURIComponent(props.vehicleId)}/auction-sheet` as const)
const selected = ref<{ file: File, version: number } | null>(null)
const uploading = ref(false)
const feedback = ref('')
const errorMessage = ref('')

function selectSheet(event: Event) {
  const input = event.currentTarget
  if (!(input instanceof HTMLInputElement)) return

  feedback.value = ''
  errorMessage.value = ''
  selected.value = null
  const file = input.files?.[0]
  input.value = ''
  if (!file) return

  if (file.size === 0 || file.size > 5_000_000 || !file.name.toLowerCase().endsWith('.pdf')) {
    errorMessage.value = 'Choose a PDF file up to 5 MB.'
    return
  }

  selected.value = { file, version: props.version }
}

async function uploadSheet() {
  const draft = selected.value
  if (!draft || uploading.value || draft.version !== props.version) return

  uploading.value = true
  feedback.value = ''
  errorMessage.value = ''
  try {
    await $fetch(endpoint.value, {
      method: 'POST',
      query: { version: draft.version },
      headers: { 'Content-Type': 'application/pdf' },
      body: draft.file,
      retry: 0,
    })
    selected.value = null
    feedback.value = 'Auction sheet saved.'
    emit('saved')
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    errorMessage.value = code === 409
      ? 'The vehicle or session changed. Reload before uploading again.'
      : 'Could not save the auction sheet. Check that it is a valid PDF or reload the vehicle before retrying.'
  } finally {
    uploading.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Auction sheet</h2>
    </template>
    <div class="space-y-4">
      <UButton v-if="hasSheet" :href="endpoint" download variant="outline">Download auction sheet</UButton>
      <p v-else>No auction sheet attached.</p>
      <form v-if="canUpload" class="space-y-3" @submit.prevent="uploadSheet">
        <UFormField :label="hasSheet ? 'Choose replacement PDF' : 'Choose auction sheet PDF'" hint="Up to 5 MB">
          <UInput type="file" accept="application/pdf,.pdf" :disabled="uploading" @change="selectSheet" />
        </UFormField>
        <p v-if="selected" class="break-all text-sm">{{ selected.file.name }}</p>
        <p v-if="selected && selected.version !== version" role="status">The vehicle changed. Select the PDF again to continue.</p>
        <UButton type="submit" :loading="uploading" :disabled="uploading || !selected || selected.version !== version">
          {{ hasSheet ? 'Replace auction sheet' : 'Attach auction sheet' }}
        </UButton>
      </form>
      <p v-if="feedback" role="status">{{ feedback }}</p>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
    </div>
  </UCard>
</template>

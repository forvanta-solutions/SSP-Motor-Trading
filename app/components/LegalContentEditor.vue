<script setup lang="ts">
import { legalContentRevisionSchema } from '../../shared/validation/legal-content'

const props = defineProps<{ kind: 'privacy' | 'terms', heading: string }>()
const endpoint = computed(() => `/api/cms/legal/${props.kind}`)
type EditorResponse = {
  revisions: { id: string, version: number, body: string, createdAt: number }[]
  publishedRevisionId: string | null
  hasNextPage: boolean
}
const page = ref(1)
const body = ref('')
const saving = ref(false)
const publishingId = ref('')
const message = ref('')
const failed = ref(false)
const { data, status, refresh } = await useFetch<EditorResponse>(endpoint, { query: { page }, server: false })

onBeforeRouteLeave(() => !body.value.trim() || window.confirm('Discard your unsaved draft?'))

async function save() {
  if (saving.value) return
  const input = legalContentRevisionSchema.safeParse({ body: body.value })
  if (!input.success) {
    failed.value = true
    message.value = 'Enter content up to 50,000 characters.'
    return
  }
  if (!window.confirm('Save this text as a private draft revision?')) return
  saving.value = true
  try {
    await $fetch(`${endpoint.value}/revisions`, { method: 'POST', body: input.data })
    page.value = 1
    await refresh()
    body.value = ''
    failed.value = false
    message.value = 'Draft saved. It is not public until you publish a revision.'
  } catch {
    failed.value = true
    message.value = 'Draft could not be confirmed. Reload the history before retrying.'
  } finally {
    saving.value = false
  }
}

async function publish(revisionId: string) {
  if (publishingId.value) return
  if (!window.confirm('Publish this approved text? Visitors will be able to read it immediately.')) return
  publishingId.value = revisionId
  try {
    await $fetch(`${endpoint.value}/publications`, { method: 'POST', body: { revisionId } })
    await refresh()
    failed.value = false
    message.value = 'Approved revision published.'
  } catch {
    failed.value = true
    message.value = 'Publication could not be confirmed. Reload the history before retrying.'
  } finally {
    publishingId.value = ''
  }
}
</script>

<template>
  <UContainer class="space-y-6 py-6">
    <div class="space-y-2">
      <h1 class="text-2xl font-semibold">{{ heading }}</h1>
      <p class="text-sm text-muted">Only the CEO may save and publish revisions. Obtain approved legal text before publication.</p>
    </div>
    <UCard>
      <template #header><h2 class="font-semibold">New private draft</h2></template>
      <form class="space-y-4" @submit.prevent="save">
        <UFormField label="Approved text" required>
          <UTextarea v-model="body" :maxlength="50000" :rows="16" />
        </UFormField>
        <UButton type="submit" :loading="saving" :disabled="!body.trim()">Save draft</UButton>
      </form>
    </UCard>
    <UCard>
      <template #header><h2 class="font-semibold">Revision history</h2></template>
      <p v-if="status === 'pending'" role="status">Loading revisions…</p>
      <p v-else-if="status === 'error'" role="alert">History could not be loaded. <UButton variant="link" @click="refresh()">Retry</UButton></p>
      <p v-else-if="!data?.revisions.length" role="status">No revisions yet.</p>
      <div v-for="revision in data?.revisions ?? []" :key="revision.id" class="space-y-3 border-b border-default py-4 last:border-0">
        <p class="font-medium">Version {{ revision.version }}</p>
        <p class="max-h-60 overflow-auto whitespace-pre-wrap text-sm">{{ revision.body }}</p>
        <p class="text-xs text-muted">Saved {{ new Date(revision.createdAt).toLocaleString('en-LK', { timeZone: 'Asia/Colombo' }) }}</p>
        <UBadge v-if="data?.publishedRevisionId === revision.id" color="success" variant="subtle">Currently published</UBadge>
        <UButton v-else type="button" variant="outline" :loading="publishingId === revision.id" :disabled="!!publishingId" @click="publish(revision.id)">
          Publish this revision
        </UButton>
      </div>
      <div v-if="data" class="mt-4 flex gap-2">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <UButton variant="outline" :disabled="!data.hasNextPage" @click="page++">Next</UButton>
      </div>
    </UCard>
    <p v-if="message" :role="failed ? 'alert' : 'status'">{{ message }}</p>
  </UContainer>
</template>

<script setup lang="ts">
import { formatColomboDateInput } from '../../../shared/time/colombo'
import { homeHeroRevisionSchema } from '../../../shared/validation/website-content'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Home page content', robots: 'noindex, nofollow' })
const page = ref(1)
const title = ref('')
const body = ref('')
const saving = ref(false)
const publishingId = ref('')
const message = ref('')
const failed = ref(false)
const { data, status, refresh } = await useFetch('/api/cms/home-hero', {
  query: { page }, server: false,
})

onBeforeRouteLeave(() => (!title.value.trim() && !body.value.trim())
  || window.confirm('Discard the unsaved home page content?'))

async function save() {
  if (saving.value) return
  const input = homeHeroRevisionSchema.safeParse({ title: title.value, body: body.value })
  if (!input.success) {
    failed.value = true
    message.value = 'Enter a title up to 160 characters and description up to 500 characters.'
    return
  }
  if (!window.confirm('Save this home page text as a draft revision?')) return
  saving.value = true
  try {
    await $fetch('/api/cms/home-hero/revisions', { method: 'POST', body: input.data })
    page.value = 1
    await refresh()
    title.value = ''
    body.value = ''
    failed.value = false
    message.value = 'Draft revision saved. Publish it separately when ready.'
  } catch {
    failed.value = true
    message.value = 'Revision could not be confirmed. Reload the history before retrying.'
  } finally {
    saving.value = false
  }
}

async function publish(revisionId: string) {
  if (publishingId.value) return
  if (!window.confirm('Publish this home page revision? Visitors will see its title and description.')) return
  publishingId.value = revisionId
  try {
    await $fetch('/api/cms/home-hero/publications', { method: 'POST', body: { revisionId } })
    await refresh()
    failed.value = false
    message.value = 'Home page revision published.'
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
    <div>
      <h1 class="text-2xl font-semibold">Home page content</h1>
      <p class="text-sm text-muted">Create a draft title and description, then publish an approved revision.</p>
    </div>
    <UCard>
      <template #header><h2 class="font-semibold">New hero revision</h2></template>
      <form class="space-y-4" @submit.prevent="save">
        <UFormField label="Title" required><UInput v-model="title" :maxlength="160" /></UFormField>
        <UFormField label="Description" required><UTextarea v-model="body" :maxlength="500" /></UFormField>
        <UButton type="submit" :loading="saving" :disabled="!title.trim() || !body.trim()">Save draft</UButton>
      </form>
    </UCard>
    <UCard>
      <template #header><h2 class="font-semibold">Revision history</h2></template>
      <p v-if="status === 'pending'" role="status">Loading revisions…</p>
      <p v-else-if="status === 'error'" role="alert">
        History could not be loaded. <UButton variant="link" @click="refresh()">Retry</UButton>
      </p>
      <p v-else-if="!data?.revisions.length" role="status">No home page revisions yet.</p>
      <div
        v-for="revision in data?.revisions ?? []" :key="revision.id"
        class="space-y-2 border-b border-default py-4 last:border-0">
        <p class="font-medium">Version {{ revision.version }} · {{ revision.title }}</p>
        <p class="whitespace-pre-wrap text-sm">{{ revision.body }}</p>
        <p class="text-xs text-muted">Saved {{ formatColomboDateInput(revision.createdAt) }} (Sri Lanka date)</p>
        <UBadge v-if="data?.publishedRevisionId === revision.id" color="success" variant="subtle">Currently published</UBadge>
        <UButton
          v-else type="button" variant="outline" :loading="publishingId === revision.id"
          :disabled="!!publishingId" @click="publish(revision.id)">Publish this revision</UButton>
      </div>
      <div v-if="data" class="mt-4 flex gap-2">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <UButton variant="outline" :disabled="!data.hasNextPage" @click="page++">Next</UButton>
      </div>
    </UCard>
    <p v-if="message" :role="failed ? 'alert' : 'status'">{{ message }}</p>
  </UContainer>
</template>

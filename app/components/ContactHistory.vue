<script setup lang="ts">
import { businessTimeZone } from '../../shared/time/colombo'
import { customerContactNoteSchema } from '../../shared/validation/customer-contact-note'

const props = defineProps<{ scope: 'customers' | 'enquiries', recordId: string }>()
interface ContactHistory {
  notes: { id: string, channel: string, note: string, contactedAt: number, authorName: string }[]
  hasNextPage: boolean
}

const endpoint = computed(() => `/api/${props.scope}/${encodeURIComponent(props.recordId)}/notes` as const)
const page = ref(1)
const { data, status, refresh } = await useFetch<ContactHistory>(endpoint, {
  method: 'GET',
  query: { page },
  server: false,
})
const draft = reactive({ channel: '', contactDate: '', note: '' })
const saving = ref(false)
const message = ref('')
const errorMessage = ref('')
const formatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: businessTimeZone })

async function appendNote() {
  if (saving.value) return

  message.value = ''
  errorMessage.value = ''
  const input = customerContactNoteSchema.safeParse(draft)
  if (!input.success) {
    errorMessage.value = 'Enter a channel, a valid contact date, and a note up to 500 characters.'
    return
  }

  saving.value = true
  try {
    await $fetch(endpoint.value, { method: 'POST', body: input.data, retry: 0 })
    Object.assign(draft, { channel: '', contactDate: '', note: '' })
    message.value = 'Contact note saved.'
    if (page.value === 1) await refresh()
    else page.value = 1
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    errorMessage.value = code === 400
      ? 'Check that the contact date is today or earlier in Sri Lanka.'
      : 'Could not confirm the save. Check the contact history before submitting again.'
    await refresh()
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Contact history</h2>
    </template>
    <div class="space-y-5">
      <form class="space-y-4" @submit.prevent="appendNote">
        <UFormField label="Contact channel" hint="For example, phone or walk-in" required>
          <UInput v-model="draft.channel" class="w-full" :maxlength="50" :disabled="saving" required />
        </UFormField>
        <UFormField label="Contact date" hint="Sri Lanka time" required>
          <UInput v-model="draft.contactDate" type="date" :disabled="saving" required />
        </UFormField>
        <UFormField label="Note" required>
          <UTextarea v-model="draft.note" class="w-full" :maxlength="500" :disabled="saving" required />
        </UFormField>
        <UButton type="submit" :loading="saving" :disabled="saving">Add contact note</UButton>
        <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
        <p v-if="message" role="status">{{ message }}</p>
      </form>
      <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading contact history…" />
      <div v-else-if="status === 'error'" class="space-y-2">
        <p role="alert">Could not load contact history.</p>
        <UButton variant="outline" @click="refresh()">Try again</UButton>
      </div>
      <template v-else-if="data">
        <p v-if="!data.notes.length">No contact notes yet.</p>
        <ul v-else class="divide-y divide-default">
          <li v-for="entry in data.notes" :key="entry.id" class="space-y-1 py-3">
            <p class="break-words font-medium">{{ entry.channel }} · {{ formatter.format(entry.contactedAt) }}</p>
            <p class="text-sm">Recorded by {{ entry.authorName }}</p>
            <p class="whitespace-pre-wrap break-words">{{ entry.note }}</p>
          </li>
        </ul>
        <nav v-if="page > 1 || data.hasNextPage" aria-label="Contact history pages" class="flex gap-2">
          <UButton variant="outline" :disabled="page === 1 || saving" @click="page--">Previous</UButton>
          <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000 || saving" @click="page++">Next</UButton>
        </nav>
      </template>
    </div>
  </UCard>
</template>

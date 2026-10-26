<script setup lang="ts">
import { businessTimeZone } from '../../shared/time/colombo'
import { canChangeEnquiryStatus } from '../../shared/validation/enquiry-status'

interface StatusHistoryPage {
  events: { version: number, status: string, recordedAt: number, authorName: string }[]
  hasNextPage: boolean
}

const props = defineProps<{ enquiryId: string }>()
const endpoint = computed(() => `/api/enquiries/${encodeURIComponent(props.enquiryId)}` as const)
const page = ref(1)
const { data, status, refresh } = await useFetch<StatusHistoryPage>(() => `${endpoint.value}/status-history`, {
  method: 'GET',
  query: { page },
  server: false,
})
const actions = [
  { value: 'in-follow-up', label: 'Move to follow-up' },
  { value: 'closed', label: 'Close enquiry' },
] as const
const selected = ref<typeof actions[number] | null>(null)
const saving = ref(false)
const feedback = ref('')
const errorMessage = ref('')
const current = computed(() => data.value?.events[0]?.status ?? 'new')
const allowed = computed(() => actions.filter(action => canChangeEnquiryStatus(current.value, action.value)))
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: businessTimeZone,
})

function statusLabel(value: string) {
  if (value === 'new') return 'New'
  if (value === 'in-follow-up') return 'In follow-up'
  if (value === 'closed') return 'Closed'
  return value
}

async function saveStatus() {
  const action = selected.value
  if (!action || saving.value || page.value !== 1 || status.value !== 'success') return

  saving.value = true
  feedback.value = ''
  errorMessage.value = ''
  try {
    await $fetch(`${endpoint.value}/status`, {
      method: 'POST',
      body: { version: data.value?.events[0]?.version ?? 0, status: action.value },
      retry: 0,
    })
    feedback.value = 'Enquiry status updated.'
  } catch (error: unknown) {
    const conflict = error instanceof Error && 'statusCode' in error && error.statusCode === 409
    errorMessage.value = conflict
      ? 'The enquiry changed. Review its current status before trying again.'
      : 'Could not confirm the change. Review the status history before trying again.'
  } finally {
    selected.value = null
    try {
      await refresh()
    } finally {
      saving.value = false
    }
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Enquiry status</h2>
    </template>
    <div class="space-y-4">
      <p v-if="status === 'idle' || status === 'pending'" role="status">Loading status history…</p>
      <div v-else-if="status === 'error'" class="space-y-2">
        <p role="alert">Could not load status history.</p>
        <UButton variant="outline" @click="refresh()">Try again</UButton>
      </div>
      <template v-else-if="data">
        <template v-if="page === 1">
          <p>Current status <strong>{{ statusLabel(current) }}</strong></p>
          <div v-if="!selected" class="flex flex-wrap gap-2">
            <UButton v-for="action in allowed" :key="action.value" variant="outline" :disabled="saving" @click="selected = action">
              {{ current === 'closed' ? 'Reopen enquiry' : action.label }}
            </UButton>
          </div>
          <form v-else class="space-y-2" @submit.prevent="saveStatus">
            <p>Change the status to {{ statusLabel(selected.value) }}?</p>
            <div class="flex gap-2">
              <UButton type="submit" :loading="saving" :disabled="saving">Confirm change</UButton>
              <UButton type="button" variant="outline" :disabled="saving" @click="selected = null">Cancel</UButton>
            </div>
          </form>
        </template>
        <p v-if="!data.events.length">No status changes recorded.</p>
        <ol v-else class="divide-y divide-default" aria-label="Status changes">
          <li v-for="entry in data.events" :key="entry.version" class="py-2">
            <p class="font-medium">{{ statusLabel(entry.status) }}</p>
            <p class="text-sm">{{ entry.authorName }} · {{ dateFormatter.format(entry.recordedAt) }}</p>
          </li>
        </ol>
        <nav v-if="page > 1 || data.hasNextPage" class="flex gap-2" aria-label="Status history pages">
          <UButton variant="outline" :disabled="page === 1 || saving || !!selected" @click="page--">Previous</UButton>
          <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000 || saving || !!selected" @click="page++">Next</UButton>
        </nav>
      </template>
      <p v-if="feedback" role="status">{{ feedback }}</p>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
    </div>
  </UCard>
</template>

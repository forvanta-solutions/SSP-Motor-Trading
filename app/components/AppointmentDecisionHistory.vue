<script setup lang="ts">
import { businessTimeZone } from '../../shared/time/colombo'
import { appointmentDecisionSchema } from '../../shared/validation/appointment-decision'

const props = defineProps<{ enquiryId: string, preferredAt: number, recipientEmail: string | null }>()
type Decision = {
  id: string
  version: number
  decision: 'confirm' | 'reject' | 'reschedule'
  scheduledAt: number | null
  reason: string | null
  decidedAt: number
  actorName: string
  emailStatus: 'claimed' | 'accepted' | 'uncertain' | null
  retryAuthorized: number
}
type History = { decisions: Decision[], hasNextPage: boolean }
const endpoint = computed(() => `/api/enquiries/${encodeURIComponent(props.enquiryId)}/appointment-decisions`)
const page = ref(1)
const { data, status, refresh } = await useFetch<History>(endpoint, { query: { page }, server: false })
const selected = ref<Decision['decision'] | null>(null)
const reason = ref('')
const scheduledLocal = ref('')
const saving = ref(false)
const emailing = ref(false)
const feedback = ref('')
const errorMessage = ref('')
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: businessTimeZone,
})
const localFormatter = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  hourCycle: 'h23', timeZone: businessTimeZone,
})
const current = computed(() => data.value?.decisions[0] ?? null)
const statusLabels = { confirm: 'Confirmed', reject: 'Rejected', reschedule: 'Rescheduled' }

function choose(decision: Decision['decision']) {
  selected.value = decision
  reason.value = ''
  scheduledLocal.value = localFormatter.format(current.value?.scheduledAt ?? props.preferredAt).replace(' ', 'T')
  feedback.value = ''
  errorMessage.value = ''
}

async function save() {
  if (!selected.value || saving.value || page.value !== 1 || status.value !== 'success') return
  const scheduledDate = scheduledLocal.value ? new Date(`${scheduledLocal.value}:00+05:30`) : null
  const scheduledAt = selected.value === 'reject' || !scheduledDate || Number.isNaN(scheduledDate.getTime())
    ? null : scheduledDate.toISOString()
  const input = appointmentDecisionSchema.safeParse({
    version: current.value?.version ?? 0,
    decision: selected.value,
    scheduledAt,
    reason: reason.value || null,
  })
  if (!input.success) {
    errorMessage.value = 'Enter the decision details and a reason when rejecting or rescheduling.'
    return
  }
  if (!window.confirm('Record this appointment decision? This does not send an email.')) return
  saving.value = true
  try {
    await $fetch(endpoint.value, { method: 'POST', body: input.data, retry: 0 })
    feedback.value = 'Decision recorded. Confirmation email must be sent separately.'
    selected.value = null
    await refresh()
  } catch {
    errorMessage.value = 'Decision could not be confirmed. Reload the history before retrying.'
    await refresh()
  } finally {
    saving.value = false
  }
}

async function sendConfirmation() {
  const decision = current.value
  if (!decision || decision.decision !== 'confirm'
    || (decision.emailStatus && !(decision.emailStatus === 'uncertain' && decision.retryAuthorized))
    || !props.recipientEmail || emailing.value) return
  if (!window.confirm(`Send the appointment confirmation to ${props.recipientEmail}? This action contacts Brevo.`)) return
  emailing.value = true
  feedback.value = ''
  errorMessage.value = ''
  try {
    const result = await $fetch<{ emailStatus: string }>(
      `/api/enquiries/${encodeURIComponent(props.enquiryId)}/appointment-emails`,
      { method: 'POST', body: { decisionId: decision.id }, retry: 0 },
    )
    feedback.value = result.emailStatus === 'accepted'
      ? 'Brevo accepted the confirmation request. Inbox delivery is not yet verified.'
      : 'The send result is uncertain. Reconcile with Brevo before any further action.'
  } catch {
    errorMessage.value = 'The send result could not be confirmed. Review the history and Brevo before taking another action.'
  } finally {
    await refresh()
    emailing.value = false
  }
}
</script>

<template>
  <UCard class="space-y-4">
    <template #header><h2 class="text-lg font-semibold">Appointment decisions</h2></template>
    <SspWheelLoader v-if="status === 'pending'" inline label="Loading decisions…" />
    <p v-else-if="status === 'error'" role="alert">Decision history unavailable. <UButton variant="link" @click="refresh()">Retry</UButton></p>
    <template v-else-if="data">
      <p v-if="page === 1">Current status: <strong>{{ current ? statusLabels[current.decision] : 'Awaiting review' }}</strong></p>
      <p v-if="page === 1 && current?.scheduledAt">Scheduled for {{ dateFormatter.format(current.scheduledAt) }} (Sri Lanka)</p>
      <div v-if="page === 1 && current?.decision === 'confirm'" class="space-y-2">
        <p v-if="current.emailStatus === 'accepted'" role="status">Brevo accepted the manually sent confirmation.</p>
        <p v-else-if="current.emailStatus === 'uncertain' && !current.retryAuthorized" role="status">Email acceptance is uncertain. Admin must reconcile with Brevo before any resend.</p>
        <p v-else-if="current.emailStatus === 'claimed'" role="status">Email send is being processed. Check before taking another action.</p>
        <p v-else-if="!recipientEmail">No email address is recorded for this request.</p>
        <UButton v-else type="button" variant="outline" :loading="emailing" @click="sendConfirmation">
          {{ current.emailStatus === 'uncertain' ? 'Resend confirmation manually' : 'Send confirmation email manually' }}
        </UButton>
      </div>
      <div v-if="page === 1 && !selected" class="flex flex-wrap gap-2">
        <UButton variant="outline" @click="choose('confirm')">Confirm</UButton>
        <UButton variant="outline" @click="choose('reschedule')">Reschedule</UButton>
        <UButton variant="outline" @click="choose('reject')">Reject</UButton>
      </div>
      <form v-else-if="page === 1 && selected" class="space-y-3" @submit.prevent="save">
        <UFormField v-if="selected !== 'reject'" label="Scheduled date and time (Sri Lanka)" required>
          <UInput v-model="scheduledLocal" type="datetime-local" />
        </UFormField>
        <UFormField :label="selected === 'confirm' ? 'Reason (optional)' : 'Reason'" :required="selected !== 'confirm'">
          <UTextarea v-model="reason" :maxlength="500" />
        </UFormField>
        <div class="flex gap-2">
          <UButton type="submit" :loading="saving">Record decision</UButton>
          <UButton type="button" variant="outline" :disabled="saving" @click="selected = null">Cancel</UButton>
        </div>
      </form>
      <ol class="divide-y divide-default" aria-label="Appointment decision history">
        <li v-for="entry in data.decisions" :key="entry.version" class="py-3">
          <p class="font-medium">{{ statusLabels[entry.decision] }} · Version {{ entry.version }}</p>
          <p v-if="entry.scheduledAt" class="text-sm">{{ dateFormatter.format(entry.scheduledAt) }} (Sri Lanka)</p>
          <p v-if="entry.reason" class="whitespace-pre-wrap text-sm">{{ entry.reason }}</p>
          <p class="text-xs text-muted">{{ entry.actorName }} · {{ dateFormatter.format(entry.decidedAt) }}</p>
        </li>
      </ol>
      <nav class="flex gap-2" aria-label="Decision history pages">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <UButton variant="outline" :disabled="!data.hasNextPage" @click="page++">Next</UButton>
      </nav>
    </template>
    <p v-if="feedback" role="status">{{ feedback }}</p>
    <p v-if="errorMessage" role="alert">{{ errorMessage }}</p>
  </UCard>
</template>

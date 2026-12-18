<script setup lang="ts">
import { businessTimeZone } from '../../../shared/time/colombo'

definePageMeta({ layout: 'account', roles: ['admin'] })
useSeoMeta({ title: 'Email delivery | SSP Motor Trading', robots: 'noindex, nofollow' })

type Attempt = {
  id: string
  attemptNumber: number
  requestedAt: number
  resolvedAt: number | null
  status: 'claimed' | 'accepted' | 'uncertain'
  providerMessageId: string | null
  retryAuthorized: number
  canAuthorize: number
}

const page = ref(1)
const filter = ref<'all' | Attempt['status']>('uncertain')
const options = [
  { label: 'Uncertain', value: 'uncertain' },
  { label: 'Claimed', value: 'claimed' },
  { label: 'Accepted', value: 'accepted' },
  { label: 'All', value: 'all' },
]
const { data, status, refresh } = await useFetch<{ attempts: Attempt[], hasNextPage: boolean }>('/api/account/email-delivery', {
  query: { page, status: filter }, server: false,
})
watch(filter, () => { page.value = 1 })
const invitationPage = ref(1)
const invitationFilter = ref<'all' | Attempt['status']>('uncertain')
const { data: invitationData, status: invitationStatus, refresh: refreshInvitations } = await useFetch<{
  attempts: Omit<Attempt, 'attemptNumber'>[], hasNextPage: boolean
}>('/api/account/invitation-email-delivery', {
  query: { page: invitationPage, status: invitationFilter }, server: false,
})
watch(invitationFilter, () => { invitationPage.value = 1 })
const resetPage = ref(1)
const resetFilter = ref<'all' | Attempt['status']>('uncertain')
const { data: resetData, status: resetStatus, refresh: refreshResets } = await useFetch<{
  attempts: Omit<Attempt, 'attemptNumber'>[], hasNextPage: boolean
}>('/api/account/password-reset-email-delivery', {
  query: { page: resetPage, status: resetFilter }, server: false,
})
watch(resetFilter, () => { resetPage.value = 1 })
const formatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: businessTimeZone,
})
const selectedAttempt = ref<string | null>(null)
const reason = ref('')
const providerEvidenceReference = ref('')
const confirmedNotAccepted = ref(false)
const saving = ref(false)
const feedback = ref('')
const errorMessage = ref('')
const selectedInvitationAttempt = ref<string | null>(null)
const invitationReason = ref('')
const invitationEvidenceReference = ref('')
const invitationConfirmedNotAccepted = ref(false)
const invitationSaving = ref(false)
const invitationFeedback = ref('')
const selectedResetAttempt = ref<string | null>(null)
const resetReason = ref('')
const resetEvidenceReference = ref('')
const resetConfirmedNotAccepted = ref(false)
const resetSaving = ref(false)
const resetFeedback = ref('')

async function authorizeResetRetry() {
  if (!selectedResetAttempt.value || resetSaving.value || !resetConfirmedNotAccepted.value
    || !resetReason.value.trim() || !resetEvidenceReference.value.trim()) return
  if (!window.confirm('Authorize a later reset request only after Brevo confirms this email was not accepted?')) return
  resetSaving.value = true
  resetFeedback.value = ''
  try {
    await $fetch(`/api/account/password-reset-email-delivery/${selectedResetAttempt.value}/authorize-retry`, {
      method: 'POST', retry: 0,
      body: { confirmedNotAccepted: true, reason: resetReason.value, providerEvidenceReference: resetEvidenceReference.value },
    })
    selectedResetAttempt.value = null
    resetReason.value = ''
    resetEvidenceReference.value = ''
    resetConfirmedNotAccepted.value = false
    resetFeedback.value = 'A later reset request is authorized. No email was sent by this action.'
  } catch {
    resetFeedback.value = 'Authorization could not be confirmed. Reload before retrying.'
  } finally {
    await refreshResets()
    resetSaving.value = false
  }
}

async function authorizeInvitationRetry() {
  if (!selectedInvitationAttempt.value || invitationSaving.value || !invitationConfirmedNotAccepted.value
    || !invitationReason.value.trim() || !invitationEvidenceReference.value.trim()) return
  if (!window.confirm('Authorize a new invitation link only after Brevo confirms this attempt was not accepted?')) return
  invitationSaving.value = true
  invitationFeedback.value = ''
  try {
    await $fetch(`/api/account/invitation-email-delivery/${selectedInvitationAttempt.value}/authorize-retry`, {
      method: 'POST', retry: 0,
      body: { confirmedNotAccepted: true, reason: invitationReason.value, providerEvidenceReference: invitationEvidenceReference.value },
    })
    selectedInvitationAttempt.value = null
    invitationReason.value = ''
    invitationEvidenceReference.value = ''
    invitationConfirmedNotAccepted.value = false
    invitationFeedback.value = 'Manual replacement authorized. Issue the new link separately from Manage accounts.'
  } catch {
    invitationFeedback.value = 'Authorization could not be confirmed. Reload before retrying.'
  } finally {
    await refreshInvitations()
    invitationSaving.value = false
  }
}

async function authorizeRetry() {
  if (!selectedAttempt.value || saving.value || !confirmedNotAccepted.value
    || !reason.value.trim() || !providerEvidenceReference.value.trim()) return
  if (!window.confirm('Authorize a manual resend only after Brevo confirms this attempt was not accepted?')) return
  saving.value = true
  feedback.value = ''
  errorMessage.value = ''
  try {
    await $fetch(`/api/account/email-delivery/${selectedAttempt.value}/authorize-retry`, {
      method: 'POST', retry: 0,
      body: { confirmedNotAccepted: true, reason: reason.value, providerEvidenceReference: providerEvidenceReference.value },
    })
    selectedAttempt.value = null
    reason.value = ''
    providerEvidenceReference.value = ''
    confirmedNotAccepted.value = false
    feedback.value = 'Manual resend authorized. An appointment user must initiate the resend separately.'
    await refresh()
  } catch {
    errorMessage.value = 'Authorization could not be confirmed. Reload before retrying.'
    await refresh()
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UContainer class="space-y-5 py-8">
    <h1 class="text-2xl font-semibold">Email delivery</h1>
    <p class="text-sm text-muted">Technical status only. Reconcile uncertain sends with Brevo before anyone retries.</p>
    <h2 class="text-xl font-semibold">Appointment confirmations</h2>
    <UFormField label="Delivery status" class="max-w-48">
      <USelect v-model="filter" :items="options" />
    </UFormField>
    <SspWheelLoader v-if="status === 'pending'" inline label="Loading delivery attempts…" />
    <div v-else-if="status === 'error'" role="alert">
      Delivery status unavailable. <UButton variant="link" @click="refresh()">Retry</UButton>
    </div>
    <p v-else-if="!data?.attempts.length" role="status">No attempts match this filter.</p>
    <ul v-else class="space-y-3">
      <li v-for="attempt in data.attempts" :key="attempt.id">
        <UCard>
          <p class="font-medium capitalize">{{ attempt.status }}</p>
          <p class="break-all text-sm">Attempt {{ attempt.attemptNumber }} · {{ attempt.id }}</p>
          <p class="text-sm text-muted">Requested {{ formatter.format(attempt.requestedAt) }} (Sri Lanka)</p>
          <p v-if="attempt.resolvedAt" class="text-sm text-muted">Resolved {{ formatter.format(attempt.resolvedAt) }} (Sri Lanka)</p>
          <p v-if="attempt.providerMessageId" class="break-all text-sm">Brevo acceptance ID: {{ attempt.providerMessageId }}</p>
          <p v-if="attempt.retryAuthorized" class="text-sm">Manual resend authorized</p>
          <UButton
            v-else-if="attempt.canAuthorize"
            variant="outline" class="mt-2" :disabled="saving"
            @click="selectedAttempt = attempt.id">
            Reconcile and authorize resend
          </UButton>
        </UCard>
      </li>
    </ul>
    <form v-if="selectedAttempt" class="space-y-3" @submit.prevent="authorizeRetry">
      <h2 class="font-semibold">Brevo reconciliation</h2>
      <p class="break-all text-sm">Attempt {{ selectedAttempt }}</p>
      <UFormField label="Brevo case or evidence reference" required>
        <UInput v-model="providerEvidenceReference" :maxlength="200" required />
      </UFormField>
      <UFormField label="Reason" required>
        <UTextarea v-model="reason" :maxlength="500" required />
      </UFormField>
      <label class="flex items-start gap-2 text-sm">
        <input v-model="confirmedNotAccepted" type="checkbox" required>
        I confirmed with Brevo that this attempt was not accepted.
      </label>
      <div class="flex gap-2">
        <UButton type="submit" :loading="saving" :disabled="saving || !confirmedNotAccepted">Authorize manual resend</UButton>
        <UButton type="button" variant="outline" :disabled="saving" @click="selectedAttempt = null">Cancel</UButton>
      </div>
    </form>
    <p v-if="feedback" role="status">{{ feedback }}</p>
    <p v-if="errorMessage" role="alert">{{ errorMessage }}</p>
    <div class="flex gap-2">
      <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
      <UButton variant="outline" :disabled="!data?.hasNextPage" @click="page++">Next</UButton>
    </div>
    <h2 class="pt-5 text-xl font-semibold">Account invitations</h2>
    <UFormField label="Invitation delivery status" class="max-w-48">
      <USelect v-model="invitationFilter" :items="options" />
    </UFormField>
    <SspWheelLoader v-if="invitationStatus === 'pending'" inline label="Loading invitation attempts…" />
    <div v-else-if="invitationStatus === 'error'" role="alert">
      Invitation delivery status unavailable. <UButton variant="link" @click="refreshInvitations()">Retry</UButton>
    </div>
    <p v-else-if="!invitationData?.attempts.length" role="status">No invitation attempts match this filter.</p>
    <ul v-else class="space-y-3">
      <li v-for="attempt in invitationData.attempts" :key="attempt.id">
        <UCard>
          <p class="font-medium capitalize">{{ attempt.status }}</p>
          <p class="break-all text-sm">Invitation attempt {{ attempt.id }}</p>
          <p class="text-sm text-muted">Requested {{ formatter.format(attempt.requestedAt) }} (Sri Lanka)</p>
          <p v-if="attempt.resolvedAt" class="text-sm text-muted">Resolved {{ formatter.format(attempt.resolvedAt) }} (Sri Lanka)</p>
          <p v-if="attempt.providerMessageId" class="break-all text-sm">Brevo acceptance ID: {{ attempt.providerMessageId }}</p>
          <p v-if="attempt.retryAuthorized" class="text-sm">Manual replacement authorized</p>
          <UButton
            v-else-if="attempt.canAuthorize"
            variant="outline" class="mt-2" :disabled="invitationSaving"
            @click="selectedInvitationAttempt = attempt.id">
            Reconcile and authorize replacement
          </UButton>
        </UCard>
      </li>
    </ul>
    <form v-if="selectedInvitationAttempt" class="space-y-3" @submit.prevent="authorizeInvitationRetry">
      <h2 class="font-semibold">Invitation Brevo reconciliation</h2>
      <p class="break-all text-sm">Attempt {{ selectedInvitationAttempt }}</p>
      <UFormField label="Brevo case or evidence reference" required>
        <UInput v-model="invitationEvidenceReference" :maxlength="200" required />
      </UFormField>
      <UFormField label="Reason" required>
        <UTextarea v-model="invitationReason" :maxlength="500" required />
      </UFormField>
      <label class="flex items-start gap-2 text-sm">
        <input v-model="invitationConfirmedNotAccepted" type="checkbox" required>
        I confirmed with Brevo that this attempt was not accepted.
      </label>
      <div class="flex gap-2">
        <UButton type="submit" :loading="invitationSaving" :disabled="invitationSaving || !invitationConfirmedNotAccepted">Authorize replacement</UButton>
        <UButton type="button" variant="outline" :disabled="invitationSaving" @click="selectedInvitationAttempt = null">Cancel</UButton>
      </div>
    </form>
    <p v-if="invitationFeedback" role="status">{{ invitationFeedback }}</p>
    <div class="flex gap-2">
      <UButton variant="outline" :disabled="invitationPage === 1" @click="invitationPage--">Previous</UButton>
      <UButton variant="outline" :disabled="!invitationData?.hasNextPage" @click="invitationPage++">Next</UButton>
    </div>
    <h2 class="pt-5 text-xl font-semibold">Password resets</h2>
    <UFormField label="Reset email delivery status" class="max-w-48">
      <USelect v-model="resetFilter" :items="options" />
    </UFormField>
    <SspWheelLoader v-if="resetStatus === 'pending'" inline label="Loading reset attempts…" />
    <div v-else-if="resetStatus === 'error'" role="alert">
      Reset delivery status unavailable. <UButton variant="link" @click="refreshResets()">Retry</UButton>
    </div>
    <p v-else-if="!resetData?.attempts.length" role="status">No reset attempts match this filter.</p>
    <ul v-else class="space-y-3">
      <li v-for="attempt in resetData.attempts" :key="attempt.id">
        <UCard>
          <p class="font-medium capitalize">{{ attempt.status }}</p>
          <p class="break-all text-sm">Reset attempt {{ attempt.id }}</p>
          <p class="text-sm text-muted">Requested {{ formatter.format(attempt.requestedAt) }} (Sri Lanka)</p>
          <p v-if="attempt.resolvedAt" class="text-sm text-muted">Resolved {{ formatter.format(attempt.resolvedAt) }} (Sri Lanka)</p>
          <p v-if="attempt.providerMessageId" class="break-all text-sm">Brevo acceptance ID: {{ attempt.providerMessageId }}</p>
          <p v-if="attempt.retryAuthorized" class="text-sm">Later reset request authorized</p>
          <UButton
            v-else-if="attempt.canAuthorize"
            variant="outline" class="mt-2" :disabled="resetSaving"
            @click="selectedResetAttempt = attempt.id">
            Reconcile and authorize later request
          </UButton>
        </UCard>
      </li>
    </ul>
    <form v-if="selectedResetAttempt" class="space-y-3" @submit.prevent="authorizeResetRetry">
      <h2 class="font-semibold">Reset email Brevo reconciliation</h2>
      <p class="break-all text-sm">Attempt {{ selectedResetAttempt }}</p>
      <UFormField label="Brevo case or evidence reference" required>
        <UInput v-model="resetEvidenceReference" :maxlength="200" required />
      </UFormField>
      <UFormField label="Reason" required>
        <UTextarea v-model="resetReason" :maxlength="500" required />
      </UFormField>
      <label class="flex items-start gap-2 text-sm">
        <input v-model="resetConfirmedNotAccepted" type="checkbox" required>
        I confirmed with Brevo that this attempt was not accepted.
      </label>
      <div class="flex gap-2">
        <UButton type="submit" :loading="resetSaving" :disabled="resetSaving || !resetConfirmedNotAccepted">Authorize later request</UButton>
        <UButton type="button" variant="outline" :disabled="resetSaving" @click="selectedResetAttempt = null">Cancel</UButton>
      </div>
    </form>
    <p v-if="resetFeedback" role="status">{{ resetFeedback }}</p>
    <div class="flex gap-2">
      <UButton variant="outline" :disabled="resetPage === 1" @click="resetPage--">Previous</UButton>
      <UButton variant="outline" :disabled="!resetData?.hasNextPage" @click="resetPage++">Next</UButton>
    </div>
  </UContainer>
</template>

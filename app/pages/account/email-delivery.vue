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
  <main class="v1-page workspace-page reservation-page">
    <header class="workspace-hero">
      <p class="eyebrow">ADMINISTRATION</p>
      <h1>Email delivery</h1>
      <p class="workspace-description">Technical status only. Reconcile uncertain sends with Brevo before anyone retries.</p>
    </header>
    <section class="admin-panel email-delivery-panel" aria-labelledby="appointments-heading">
      <div class="email-delivery-head">
        <div>
          <p class="eyebrow">CUSTOMER EMAIL</p>
          <h2 id="appointments-heading">Appointment confirmations</h2>
        </div>
        <label>Delivery status
          <select v-model="filter">
            <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
        </label>
      </div>
      <p v-if="status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading delivery attempts…" /></p>
      <div v-else-if="status === 'error'" class="reservation-feedback is-error" role="alert">
        Delivery status unavailable. <button type="button" class="inventory-text-button" @click="refresh()">Retry</button>
      </div>
      <p v-else-if="!data?.attempts.length" class="import-subtle" role="status">No attempts match this filter.</p>
      <div v-else class="reservation-table-wrap">
        <table class="reservation-table">
          <thead><tr><th scope="col">Status</th><th scope="col">Attempt</th><th scope="col">Requested</th><th scope="col">Brevo acceptance ID</th><th scope="col">Action</th></tr></thead>
          <tbody>
            <tr v-for="attempt in data.attempts" :key="attempt.id">
              <td><span class="reservation-status" :class="`is-${attempt.status}`">{{ attempt.status }}</span></td>
              <td class="break-all">Attempt {{ attempt.attemptNumber }}<small>{{ attempt.id }}</small></td>
              <td>{{ formatter.format(attempt.requestedAt) }}<small v-if="attempt.resolvedAt">Resolved {{ formatter.format(attempt.resolvedAt) }}</small><small v-else>Sri Lanka time</small></td>
              <td class="break-all">{{ attempt.providerMessageId ?? 'None' }}</td>
              <td>
                <span v-if="attempt.retryAuthorized" class="import-subtle">Manual resend authorized</span>
                <button v-else-if="attempt.canAuthorize" type="button" class="inventory-secondary" :disabled="saving" @click="selectedAttempt = attempt.id">Reconcile and authorize resend</button>
                <span v-else class="sale-muted">None</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <form v-if="selectedAttempt" class="reservation-form import-form" @submit.prevent="authorizeRetry">
        <div class="reservation-form-heading">
          <p class="eyebrow">BREVO RECONCILIATION</p>
          <h2>Brevo reconciliation</h2>
        </div>
        <p class="import-form-note break-all">Attempt {{ selectedAttempt }}</p>
        <label>Brevo case or evidence reference
          <input v-model="providerEvidenceReference" maxlength="200" required>
        </label>
        <label>Reason
          <textarea v-model="reason" rows="3" maxlength="500" required />
        </label>
        <label class="email-delivery-confirm">
          <input v-model="confirmedNotAccepted" type="checkbox" required>
          I confirmed with Brevo that this attempt was not accepted.
        </label>
        <div class="reservation-detail-actions">
          <button type="submit" class="primary-button" :disabled="saving || !confirmedNotAccepted">{{ saving ? 'Saving…' : 'Authorize manual resend' }}</button>
          <button type="button" class="inventory-text-button" :disabled="saving" @click="selectedAttempt = null">Cancel</button>
        </div>
      </form>
      <p v-if="feedback" class="reservation-feedback" role="status">{{ feedback }}</p>
      <p v-if="errorMessage" class="reservation-feedback is-error" role="alert">{{ errorMessage }}</p>
      <nav v-if="page > 1 || data?.hasNextPage" class="inventory-pagination" aria-label="Appointment confirmations pages">
        <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
        <span>Page {{ page }}</span>
        <button type="button" class="inventory-secondary" :disabled="!data?.hasNextPage" @click="page++">Next</button>
      </nav>
    </section>
    <section class="admin-panel email-delivery-panel" aria-labelledby="invitations-heading">
      <div class="email-delivery-head">
        <div>
          <p class="eyebrow">STAFF EMAIL</p>
          <h2 id="invitations-heading">Account invitations</h2>
        </div>
        <label>Invitation delivery status
          <select v-model="invitationFilter">
            <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
        </label>
      </div>
      <p v-if="invitationStatus === 'pending'" class="public-state"><SspWheelLoader inline label="Loading invitation attempts…" /></p>
      <div v-else-if="invitationStatus === 'error'" class="reservation-feedback is-error" role="alert">
        Invitation delivery status unavailable. <button type="button" class="inventory-text-button" @click="refreshInvitations()">Retry</button>
      </div>
      <p v-else-if="!invitationData?.attempts.length" class="import-subtle" role="status">No invitation attempts match this filter.</p>
      <div v-else class="reservation-table-wrap">
        <table class="reservation-table">
          <thead><tr><th scope="col">Status</th><th scope="col">Attempt</th><th scope="col">Requested</th><th scope="col">Brevo acceptance ID</th><th scope="col">Action</th></tr></thead>
          <tbody>
            <tr v-for="attempt in invitationData.attempts" :key="attempt.id">
              <td><span class="reservation-status" :class="`is-${attempt.status}`">{{ attempt.status }}</span></td>
              <td class="break-all">Invitation attempt<small>{{ attempt.id }}</small></td>
              <td>{{ formatter.format(attempt.requestedAt) }}<small v-if="attempt.resolvedAt">Resolved {{ formatter.format(attempt.resolvedAt) }}</small><small v-else>Sri Lanka time</small></td>
              <td class="break-all">{{ attempt.providerMessageId ?? 'None' }}</td>
              <td>
                <span v-if="attempt.retryAuthorized" class="import-subtle">Manual replacement authorized</span>
                <button v-else-if="attempt.canAuthorize" type="button" class="inventory-secondary" :disabled="invitationSaving" @click="selectedInvitationAttempt = attempt.id">Reconcile and authorize replacement</button>
                <span v-else class="sale-muted">None</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <form v-if="selectedInvitationAttempt" class="reservation-form import-form" @submit.prevent="authorizeInvitationRetry">
        <div class="reservation-form-heading">
          <p class="eyebrow">BREVO RECONCILIATION</p>
          <h2>Invitation Brevo reconciliation</h2>
        </div>
        <p class="import-form-note break-all">Attempt {{ selectedInvitationAttempt }}</p>
        <label>Brevo case or evidence reference
          <input v-model="invitationEvidenceReference" maxlength="200" required>
        </label>
        <label>Reason
          <textarea v-model="invitationReason" rows="3" maxlength="500" required />
        </label>
        <label class="email-delivery-confirm">
          <input v-model="invitationConfirmedNotAccepted" type="checkbox" required>
          I confirmed with Brevo that this attempt was not accepted.
        </label>
        <div class="reservation-detail-actions">
          <button type="submit" class="primary-button" :disabled="invitationSaving || !invitationConfirmedNotAccepted">{{ invitationSaving ? 'Saving…' : 'Authorize replacement' }}</button>
          <button type="button" class="inventory-text-button" :disabled="invitationSaving" @click="selectedInvitationAttempt = null">Cancel</button>
        </div>
      </form>
      <p v-if="invitationFeedback" class="reservation-feedback" role="status">{{ invitationFeedback }}</p>
      <nav v-if="invitationPage > 1 || invitationData?.hasNextPage" class="inventory-pagination" aria-label="Account invitations pages">
        <button type="button" class="inventory-secondary" :disabled="invitationPage === 1" @click="invitationPage--">Previous</button>
        <span>Page {{ invitationPage }}</span>
        <button type="button" class="inventory-secondary" :disabled="!invitationData?.hasNextPage" @click="invitationPage++">Next</button>
      </nav>
    </section>
    <section class="admin-panel email-delivery-panel" aria-labelledby="resets-heading">
      <div class="email-delivery-head">
        <div>
          <p class="eyebrow">STAFF EMAIL</p>
          <h2 id="resets-heading">Password resets</h2>
        </div>
        <label>Reset email delivery status
          <select v-model="resetFilter">
            <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
        </label>
      </div>
      <p v-if="resetStatus === 'pending'" class="public-state"><SspWheelLoader inline label="Loading reset attempts…" /></p>
      <div v-else-if="resetStatus === 'error'" class="reservation-feedback is-error" role="alert">
        Reset delivery status unavailable. <button type="button" class="inventory-text-button" @click="refreshResets()">Retry</button>
      </div>
      <p v-else-if="!resetData?.attempts.length" class="import-subtle" role="status">No reset attempts match this filter.</p>
      <div v-else class="reservation-table-wrap">
        <table class="reservation-table">
          <thead><tr><th scope="col">Status</th><th scope="col">Attempt</th><th scope="col">Requested</th><th scope="col">Brevo acceptance ID</th><th scope="col">Action</th></tr></thead>
          <tbody>
            <tr v-for="attempt in resetData.attempts" :key="attempt.id">
              <td><span class="reservation-status" :class="`is-${attempt.status}`">{{ attempt.status }}</span></td>
              <td class="break-all">Reset attempt<small>{{ attempt.id }}</small></td>
              <td>{{ formatter.format(attempt.requestedAt) }}<small v-if="attempt.resolvedAt">Resolved {{ formatter.format(attempt.resolvedAt) }}</small><small v-else>Sri Lanka time</small></td>
              <td class="break-all">{{ attempt.providerMessageId ?? 'None' }}</td>
              <td>
                <span v-if="attempt.retryAuthorized" class="import-subtle">Later reset request authorized</span>
                <button v-else-if="attempt.canAuthorize" type="button" class="inventory-secondary" :disabled="resetSaving" @click="selectedResetAttempt = attempt.id">Reconcile and authorize later request</button>
                <span v-else class="sale-muted">None</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <form v-if="selectedResetAttempt" class="reservation-form import-form" @submit.prevent="authorizeResetRetry">
        <div class="reservation-form-heading">
          <p class="eyebrow">BREVO RECONCILIATION</p>
          <h2>Reset email Brevo reconciliation</h2>
        </div>
        <p class="import-form-note break-all">Attempt {{ selectedResetAttempt }}</p>
        <label>Brevo case or evidence reference
          <input v-model="resetEvidenceReference" maxlength="200" required>
        </label>
        <label>Reason
          <textarea v-model="resetReason" rows="3" maxlength="500" required />
        </label>
        <label class="email-delivery-confirm">
          <input v-model="resetConfirmedNotAccepted" type="checkbox" required>
          I confirmed with Brevo that this attempt was not accepted.
        </label>
        <div class="reservation-detail-actions">
          <button type="submit" class="primary-button" :disabled="resetSaving || !resetConfirmedNotAccepted">{{ resetSaving ? 'Saving…' : 'Authorize later request' }}</button>
          <button type="button" class="inventory-text-button" :disabled="resetSaving" @click="selectedResetAttempt = null">Cancel</button>
        </div>
      </form>
      <p v-if="resetFeedback" class="reservation-feedback" role="status">{{ resetFeedback }}</p>
      <nav v-if="resetPage > 1 || resetData?.hasNextPage" class="inventory-pagination" aria-label="Password resets pages">
        <button type="button" class="inventory-secondary" :disabled="resetPage === 1" @click="resetPage--">Previous</button>
        <span>Page {{ resetPage }}</span>
        <button type="button" class="inventory-secondary" :disabled="!resetData?.hasNextPage" @click="resetPage++">Next</button>
      </nav>
    </section>
  </main>
</template>

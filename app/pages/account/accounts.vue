<script setup lang="ts">
definePageMeta({ layout: 'account', roles: ['admin'] })
const roleLabels: Record<string, string> = { admin: 'Admin', ceo: 'CEO', manager: 'MD/Manager', staff: 'Staff', representative: 'Representative' }

const page = ref(1)
const { data, status, error, refresh } = await useFetch('/api/auth/accounts', {
  key: 'admin-account-list',
  query: { page },
  server: false,
})
const selected = ref<{ id: string, name: string } | null>(null)
const reason = ref('')
const saving = ref(false)
const feedback = ref('')
const invitationAction = ref<{ account: { id: string, name: string }, action: 'replace' | 'revoke' } | null>(null)
const replacementLink = ref('')
const actionInProgress = computed(() => saving.value || selected.value !== null || invitationAction.value !== null || !!replacementLink.value)

useSeoMeta({ title: 'Manage accounts', robots: 'noindex, nofollow' })

function selectAccount(account: { id: string, name: string }) {
  selected.value = account
  reason.value = ''
  feedback.value = ''
}

function changePage(nextPage: number) {
  selected.value = null
  reason.value = ''
  feedback.value = ''
  page.value = nextPage
}

function selectInvitation(account: { id: string, name: string }, action: 'replace' | 'revoke') {
  invitationAction.value = { account, action }
  feedback.value = ''
}

async function submitInvitationAction() {
  const selection = invitationAction.value
  if (!selection || saving.value) return

  saving.value = true
  feedback.value = ''
  try {
    if (selection.action === 'replace') {
      const invitation = await $fetch(`/api/auth/invitations/${selection.account.id}/replace`, { method: 'POST' })
      const link = new URL('/activate-invitation', window.location.origin)
      link.hash = new URLSearchParams({ token: invitation.token }).toString()
      replacementLink.value = link.href
      feedback.value = 'Replacement link created. The previous link is invalid.'
    } else {
      await $fetch(`/api/auth/invitations/${selection.account.id}/revoke`, { method: 'POST' })
      feedback.value = 'Invitation revoked. The account is still pending.'
    }
    invitationAction.value = null
  } catch {
    feedback.value = 'The invitation request failed. It may no longer be pending, or your session may have expired.'
  } finally {
    saving.value = false
  }
}

async function copyReplacementLink() {
  try {
    await navigator.clipboard.writeText(replacementLink.value)
    feedback.value = 'Replacement link copied.'
  } catch {
    feedback.value = 'Clipboard unavailable. Select and copy the link manually.'
  }
}

async function submitDeactivation() {
  if (!selected.value || !reason.value.trim() || saving.value) {
    return
  }

  saving.value = true
  feedback.value = ''
  try {
    await $fetch(`/api/auth/accounts/${selected.value.id}/deactivate`, {
      method: 'POST',
      body: { reason: reason.value.trim() },
    })
    selected.value = null
    reason.value = ''
    feedback.value = 'Account deactivated and sessions revoked.'
    await refresh()
  } catch {
    feedback.value = 'The request failed. Check your session and refresh the account list before retrying.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="v1-page workspace-page reservation-page">
    <header class="workspace-hero workspace-hero-row">
      <div>
        <p class="eyebrow">ADMINISTRATION</p>
        <h1>Accounts</h1>
        <p class="workspace-description">Invite, review and deactivate staff accounts.</p>
      </div>
      <div v-if="data" class="workspace-hero-actions">
        <NuxtLink to="/account/invite" class="primary-button">+ Invite a test account</NuxtLink>
      </div>
    </header>
    <p v-if="status === 'pending' || status === 'idle'" class="public-state"><SspWheelLoader inline label="Loading accounts…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>Unable to load accounts</h2>
      <p role="alert">An active Admin session is required.</p>
      <p class="reservation-empty-actions"><NuxtLink to="/sign-in?next=accounts" class="primary-button">Sign in</NuxtLink></p>
    </div>
    <template v-else-if="data">
      <div v-if="!data.accounts.length" class="reservation-empty" role="status">
        <h2>No accounts on this page</h2>
      </div>
      <div v-else class="account-table-wrap reservation-table-wrap">
        <table class="reservation-table account-table">
          <thead>
            <tr><th scope="col">User</th><th scope="col">Name</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Actions</th></tr>
          </thead>
          <tbody>
            <tr v-for="account in data.accounts" :key="account.id">
              <td><strong>@{{ account.username }}</strong><small v-if="account.isTestAccount">Test account</small></td>
              <td>{{ account.name }}</td>
              <td>{{ roleLabels[account.role] ?? account.role }}</td>
              <td><span class="reservation-status" :class="`is-${account.status}`">{{ account.status }}</span></td>
              <td>
                <div class="account-actions">
                  <button
                    v-if="account.status === 'active' && ['manager', 'staff', 'representative'].includes(account.role)"
                    type="button" class="inventory-danger" :disabled="actionInProgress" @click="selectAccount(account)"
                  >Deactivate</button>
                  <template v-if="account.status === 'pending' && account.isTestAccount && account.role !== 'admin'">
                    <button type="button" class="inventory-secondary" :disabled="actionInProgress" @click="selectInvitation(account, 'replace')">Replace link</button>
                    <button type="button" class="inventory-secondary" :disabled="actionInProgress" @click="selectInvitation(account, 'revoke')">Revoke link</button>
                  </template>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <form v-if="selected" class="reservation-form import-form" @submit.prevent="submitDeactivation">
        <div class="reservation-form-heading">
          <p class="eyebrow">DEACTIVATE ACCOUNT</p>
          <h2>Deactivate {{ selected.name }}</h2>
        </div>
        <p class="import-form-note">This also revokes their sessions.</p>
        <label>Reason
          <textarea v-model="reason" rows="3" maxlength="500" :disabled="saving" required />
        </label>
        <div class="reservation-detail-actions">
          <button type="submit" class="inventory-danger" :disabled="saving || !reason.trim()">{{ saving ? 'Saving…' : 'Confirm deactivation' }}</button>
          <button type="button" class="inventory-text-button" :disabled="saving" @click="selected = null">Cancel</button>
        </div>
      </form>
      <form v-if="invitationAction" class="reservation-form import-form" @submit.prevent="submitInvitationAction">
        <p v-if="invitationAction.action === 'replace'" class="import-form-note">Issue a new link for {{ invitationAction.account.name }}? The previous link will stop working.</p>
        <p v-else class="import-form-note">Revoke the invitation link for {{ invitationAction.account.name }}?</p>
        <div class="reservation-detail-actions">
          <button type="submit" class="primary-button" :disabled="saving">{{ saving ? 'Saving…' : `Confirm ${invitationAction.action === 'replace' ? 'replacement' : 'revocation'}` }}</button>
          <button type="button" class="inventory-text-button" :disabled="saving" @click="invitationAction = null">Cancel</button>
        </div>
      </form>
      <div v-if="replacementLink" class="reservation-form import-form">
        <label>Private replacement activation link
          <input :value="replacementLink" readonly>
        </label>
        <div class="reservation-detail-actions">
          <button type="button" class="primary-button" @click="copyReplacementLink">Copy link</button>
          <button type="button" class="inventory-text-button" @click="replacementLink = ''">Close link</button>
        </div>
      </div>
      <p v-if="feedback" class="reservation-feedback" role="status">{{ feedback }}</p>
      <nav v-if="page > 1 || data.hasNextPage" class="inventory-pagination" aria-label="Account pages">
        <button type="button" class="inventory-secondary" :disabled="page === 1 || actionInProgress" @click="changePage(page - 1)">Previous</button>
        <span>Page {{ page }}</span>
        <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage || actionInProgress" @click="changePage(page + 1)">Next</button>
      </nav>
    </template>
  </main>
</template>

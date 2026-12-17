<script setup lang="ts">
definePageMeta({ layout: 'account', roles: ['admin'] })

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
  <main class="mx-auto max-w-4xl space-y-6 px-4 py-10">
    <h1 class="text-2xl font-semibold">Manage accounts</h1>
    <p v-if="status === 'pending' || status === 'idle'">Loading accounts…</p>
    <div v-else-if="error">
      <p role="alert">Unable to load accounts. An active Admin session is required.</p>
      <NuxtLink to="/sign-in?next=accounts" class="underline">Sign in</NuxtLink>
    </div>
    <template v-else-if="data">
      <UButton to="/account/invite" variant="outline">Invite a test account</UButton>
      <p v-if="!data.accounts.length">No accounts on this page.</p>
      <ul v-else class="divide-y divide-default">
        <li v-for="account in data.accounts" :key="account.id" class="flex flex-wrap items-center justify-between gap-3 py-3">
          <div>
            <p class="font-medium">{{ account.name }} ({{ account.username }})</p>
            <p class="text-sm capitalize">{{ account.role }} · {{ account.status }}</p>
          </div>
          <UButton
            v-if="account.status === 'active' && ['manager', 'staff', 'representative'].includes(account.role)"
            color="neutral"
            variant="outline"
            :disabled="actionInProgress"
            @click="selectAccount(account)"
          >
            Deactivate
          </UButton>
          <div v-if="account.status === 'pending' && account.isTestAccount && account.role !== 'admin'" class="flex flex-wrap gap-2">
            <UButton color="neutral" variant="outline" :disabled="actionInProgress" @click="selectInvitation(account, 'replace')">Replace link</UButton>
            <UButton color="neutral" variant="outline" :disabled="actionInProgress" @click="selectInvitation(account, 'revoke')">Revoke link</UButton>
          </div>
        </li>
      </ul>
      <form v-if="selected" class="space-y-3 rounded-lg border border-default p-4" @submit.prevent="submitDeactivation">
        <p>Deactivate {{ selected.name }} and revoke their sessions?</p>
        <UFormField label="Reason" required>
          <UTextarea v-model="reason" class="w-full" required :maxlength="500" :disabled="saving" />
        </UFormField>
        <div class="flex flex-wrap gap-2">
          <UButton type="submit" color="error" :loading="saving" :disabled="!reason.trim()">Confirm deactivation</UButton>
          <UButton type="button" color="neutral" variant="ghost" :disabled="saving" @click="selected = null">Cancel</UButton>
        </div>
      </form>
      <form v-if="invitationAction" class="space-y-3 rounded-lg border border-default p-4" @submit.prevent="submitInvitationAction">
        <p v-if="invitationAction.action === 'replace'">Issue a new link for {{ invitationAction.account.name }}? The previous link will stop working.</p>
        <p v-else>Revoke the invitation link for {{ invitationAction.account.name }}?</p>
        <div class="flex flex-wrap gap-2">
          <UButton type="submit" :loading="saving" :disabled="saving">Confirm {{ invitationAction.action === 'replace' ? 'replacement' : 'revocation' }}</UButton>
          <UButton type="button" color="neutral" variant="ghost" :disabled="saving" @click="invitationAction = null">Cancel</UButton>
        </div>
      </form>
      <div v-if="replacementLink" class="space-y-3 rounded-lg border border-default p-4">
        <UFormField label="Private replacement activation link">
          <UInput :model-value="replacementLink" class="w-full" readonly />
        </UFormField>
        <div class="flex flex-wrap gap-2">
          <UButton @click="copyReplacementLink">Copy link</UButton>
          <UButton color="neutral" variant="ghost" @click="replacementLink = ''">Close link</UButton>
        </div>
      </div>
      <p v-if="feedback" role="status">{{ feedback }}</p>
      <nav aria-label="Account pages" class="flex items-center gap-3">
        <UButton color="neutral" variant="outline" :disabled="page === 1 || actionInProgress" @click="changePage(page - 1)">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton color="neutral" variant="outline" :disabled="!data.hasNextPage || actionInProgress" @click="changePage(page + 1)">Next</UButton>
      </nav>
    </template>
  </main>
</template>

<script setup lang="ts">
import { accountInvitationSchema } from '../../../shared/validation/account-invitation'

definePageMeta({ layout: 'account', roles: ['admin'] })
useSeoMeta({ title: 'Invite a test account', robots: 'noindex, nofollow' })

const { data: session, status } = await useFetch('/api/auth/session', {
  key: 'account-layout-session',
  server: false,
})
const account = reactive({ name: '', username: '', email: '', phone: '', role: 'staff' })
const roles = [
  { label: 'CEO', value: 'ceo' },
  { label: 'Manager', value: 'manager' },
  { label: 'Staff', value: 'staff' },
  { label: 'Representative', value: 'representative' },
]
const submitting = ref(false)
const activationLink = ref('')
const feedback = ref('')
const errorMessage = ref('')

async function issueInvitation() {
  if (submitting.value || activationLink.value) return

  errorMessage.value = ''
  const parsed = accountInvitationSchema.safeParse(account)
  if (!parsed.success) {
    errorMessage.value = 'Enter valid account details. Usernames may contain letters, numbers, dots, underscores, and hyphens.'
    return
  }

  submitting.value = true
  try {
    const invitation = await $fetch('/api/auth/invitations', { method: 'POST', body: parsed.data })
    const link = new URL('/activate-invitation', window.location.origin)
    link.hash = new URLSearchParams({ token: invitation.token }).toString()
    activationLink.value = link.href
    clearNuxtData('admin-account-list')
  } catch (error: unknown) {
    const statusCode = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    errorMessage.value = statusCode === 409
      ? 'That username or email is already in use, or a CEO account already exists.'
      : statusCode === 400
        ? 'This environment only accepts @example.test test accounts.'
        : 'The invitation could not be issued. Check your Admin session before retrying.'
  } finally {
    submitting.value = false
  }
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(activationLink.value)
    feedback.value = 'Activation link copied.'
  } catch {
    feedback.value = 'Clipboard unavailable. Select and copy the link manually.'
  }
}
</script>

<template>
  <main class="v1-page workspace-page reservation-single">
    <NuxtLink to="/account/accounts" class="workspace-back">← Back to accounts</NuxtLink>
    <section class="reservation-form import-form" aria-labelledby="invite-heading">
      <div class="reservation-form-heading">
        <p class="eyebrow">ADMINISTRATION</p>
        <h1 id="invite-heading">Invite a test account</h1>
      </div>
      <p v-if="status === 'pending' || status === 'idle'" class="public-state" role="status">Checking Admin access…</p>
      <div v-else-if="session?.role !== 'admin'" class="reservation-feedback is-error">
        <span role="alert">An active Admin session is required.</span>
        <NuxtLink to="/sign-in?next=accounts" class="reservation-link">Sign in</NuxtLink>
      </div>
      <template v-else-if="activationLink">
        <p class="reservation-feedback" role="status">Invitation created. Open the private activation link in a separate browser session to test activation.</p>
        <label>Activation link
          <input :value="activationLink" readonly>
        </label>
        <div class="reservation-detail-actions">
          <button type="button" class="primary-button" @click="copyLink">Copy activation link</button>
          <NuxtLink to="/account/accounts" class="inventory-secondary">Back to accounts</NuxtLink>
        </div>
        <p v-if="feedback" class="reservation-feedback" role="status">{{ feedback }}</p>
      </template>
      <form v-else class="import-form" @submit.prevent="issueInvitation">
        <div class="import-edit-grid">
          <label>Name<input v-model="account.name" maxlength="100" required></label>
          <label>Username<input v-model="account.username" maxlength="64" required></label>
          <label>Email<input v-model="account.email" type="email" maxlength="254" required></label>
          <label>Phone<input v-model="account.phone" type="tel" maxlength="32" required></label>
          <label class="import-wide">Role
            <select v-model="account.role" required>
              <option v-for="option in roles" :key="option.value" :value="option.value">{{ option.label }}</option>
            </select>
          </label>
        </div>
        <p v-if="errorMessage" class="reservation-feedback is-error" role="alert">{{ errorMessage }}</p>
        <div class="reservation-detail-actions">
          <button type="submit" class="primary-button" :disabled="submitting">{{ submitting ? 'Creating…' : 'Create invitation' }}</button>
        </div>
      </form>
    </section>
  </main>
</template>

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
  <UCard class="mx-auto my-10 w-full max-w-lg">
    <template #header>
      <h1 class="text-xl font-semibold">Invite a test account</h1>
    </template>
    <p v-if="status === 'pending' || status === 'idle'">Checking Admin access…</p>
    <div v-else-if="session?.role !== 'admin'" class="space-y-3">
      <p role="alert">An active Admin session is required.</p>
      <UButton to="/sign-in?next=accounts">Sign in</UButton>
    </div>
    <div v-else-if="activationLink" class="space-y-4">
      <p>Invitation created. Open the private activation link in a separate browser session to test activation.</p>
      <UFormField label="Activation link">
        <UInput :model-value="activationLink" class="w-full" readonly />
      </UFormField>
      <div class="flex flex-wrap gap-2">
        <UButton @click="copyLink">Copy activation link</UButton>
        <UButton to="/account/accounts" color="neutral" variant="outline">Back to accounts</UButton>
      </div>
      <p v-if="feedback" role="status">{{ feedback }}</p>
    </div>
    <form v-else class="space-y-4" @submit.prevent="issueInvitation">
      <UFormField label="Name" required>
        <UInput v-model="account.name" class="w-full" :maxlength="100" required />
      </UFormField>
      <UFormField label="Username" required>
        <UInput v-model="account.username" class="w-full" :maxlength="64" required />
      </UFormField>
      <UFormField label="Email" required>
        <UInput v-model="account.email" class="w-full" type="email" :maxlength="254" required />
      </UFormField>
      <UFormField label="Phone" required>
        <UInput v-model="account.phone" class="w-full" type="tel" :maxlength="32" required />
      </UFormField>
      <UFormField label="Role" required>
        <USelect v-model="account.role" :items="roles" class="w-full" />
      </UFormField>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      <UButton type="submit" :loading="submitting" :disabled="submitting">Create invitation</UButton>
    </form>
  </UCard>
</template>

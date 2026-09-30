<script setup lang="ts">
import { invitationActivationSchema } from '../../shared/validation/invitation-activation'

const token = ref('')
const password = ref('')
const confirmation = ref('')
const ready = ref(false)
const submitting = ref(false)
const activated = ref(false)
const errorMessage = ref('')

useSeoMeta({ title: 'Activate your account', robots: 'noindex, nofollow' })

onMounted(() => {
  const fragment = window.location.hash.slice(1)
  const value = new URLSearchParams(fragment).get('token') ?? ''

  if (fragment) {
    window.history.replaceState(window.history.state, '', window.location.pathname)
  }

  token.value = /^[0-9a-f]{64}$/.test(value) ? value : ''
  ready.value = true
})

async function activate() {
  if (submitting.value) {
    return
  }

  errorMessage.value = ''
  const input = invitationActivationSchema.safeParse({
    token: token.value,
    password: password.value,
    confirmation: confirmation.value,
  })

  if (!input.success || Array.from(password.value).length < 15) {
    errorMessage.value = 'Use at least 15 characters and enter the same password twice.'
    return
  }

  submitting.value = true

  try {
    await $fetch('/api/auth/activate-invitation', { method: 'POST', body: input.data })
    activated.value = true
    token.value = ''
    password.value = ''
    confirmation.value = ''
  } catch {
    errorMessage.value = 'Activation failed. Check your invitation or ask your Admin for a new link.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <UCard class="mx-auto w-full max-w-md">
    <template #header>
      <h1 class="text-xl font-semibold">Activate your account</h1>
    </template>

    <p v-if="activated" role="status">Your account is activated. You can now sign in.</p>
    <p v-else-if="!ready" role="status">Checking your invitation…</p>
    <p v-else-if="!token" role="status">Open the activation link provided by your Admin.</p>

    <form v-else class="space-y-4" @submit.prevent="activate">
      <UFormField label="New password" hint="At least 15 characters" required>
        <UInput
          v-model="password"
          class="w-full"
          type="password"
          autocomplete="new-password"
          :maxlength="128"
          required
        />
      </UFormField>

      <UFormField label="Confirm password" required>
        <UInput
          v-model="confirmation"
          class="w-full"
          type="password"
          autocomplete="new-password"
          :maxlength="128"
          required
        />
      </UFormField>

      <p v-if="errorMessage" class="text-error" role="alert">{{ errorMessage }}</p>
      <UButton type="submit" :loading="submitting" :disabled="submitting">
        Activate account
      </UButton>
    </form>
  </UCard>
</template>

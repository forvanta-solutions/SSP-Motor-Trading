<script setup lang="ts">
import { totpEnrollmentChallengeSchema, totpEnrollmentConfirmSchema } from '../../shared/validation/totp-enrollment'

const username = ref('')
const password = ref('')
const token = ref('')
const secret = ref('')
const code = ref('')
const busy = ref(false)
const complete = ref(false)
const errorMessage = ref('')

useSeoMeta({ title: 'Set up authenticator', robots: 'noindex, nofollow' })

function clearSetup() {
  token.value = ''
  secret.value = ''
  code.value = ''
  errorMessage.value = ''
}

async function startSetup() {
  if (busy.value) return

  const input = totpEnrollmentChallengeSchema.safeParse({ username: username.value.trim(), password: password.value })
  if (!input.success) {
    errorMessage.value = 'Enter your username and password.'
    return
  }

  busy.value = true
  clearSetup()
  try {
    const challenge = await $fetch('/api/auth/totp/enrollment-challenge', { method: 'POST', body: input.data })
    const setup = await $fetch('/api/auth/totp/enrollment-start', { method: 'POST', body: { token: challenge.token } })
    token.value = challenge.token
    secret.value = setup.secret
  } catch {
    errorMessage.value = 'Setup is unavailable. Check your credentials. If you have already enrolled, sign in instead.'
  } finally {
    password.value = ''
    busy.value = false
  }
}

async function confirmSetup() {
  if (busy.value) return

  const input = totpEnrollmentConfirmSchema.safeParse({ token: token.value, code: code.value.trim() })
  if (!input.success) {
    errorMessage.value = 'Enter the six-digit code from your authenticator.'
    return
  }

  busy.value = true
  errorMessage.value = ''
  try {
    await $fetch('/api/auth/totp/enrollment-confirm', { method: 'POST', body: input.data })
    clearSetup()
    complete.value = true
  } catch {
    code.value = ''
    errorMessage.value = 'The code or setup session was rejected. Try a fresh code or start again.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UCard class="mx-auto w-full max-w-md">
    <template #header>
      <h1 class="text-xl font-semibold">Set up authenticator</h1>
    </template>

    <div v-if="complete" class="space-y-4">
      <p role="status">Authenticator setup is complete. Wait for the next code before signing in.</p>
      <UButton to="/sign-in?next=recovery-codes">Sign in</UButton>
    </div>

    <form v-else-if="secret" class="space-y-4" @submit.prevent="confirmSetup">
      <p>Add a time-based account in your authenticator app using this private setup key.</p>
      <code class="block break-all rounded-md bg-muted p-3">{{ secret }}</code>
      <UFormField label="Six-digit authenticator code" required>
        <UInput v-model="code" class="w-full" inputmode="numeric" autocomplete="one-time-code" :maxlength="6" required />
      </UFormField>
      <div class="flex flex-wrap gap-2">
        <UButton type="submit" :loading="busy" :disabled="busy">Confirm setup</UButton>
        <UButton type="button" variant="ghost" :disabled="busy" @click="clearSetup">Start again</UButton>
      </div>
    </form>

    <form v-else class="space-y-4" @submit.prevent="startSetup">
      <UFormField label="Username" required>
        <UInput v-model="username" class="w-full" autocomplete="username" :maxlength="64" required />
      </UFormField>
      <UFormField label="Password" required>
        <UInput v-model="password" class="w-full" type="password" autocomplete="current-password" :maxlength="128" required />
      </UFormField>
      <div class="flex flex-wrap items-center gap-3">
        <UButton type="submit" :loading="busy" :disabled="busy">Begin setup</UButton>
        <NuxtLink to="/sign-in" class="text-sm text-primary underline">Back to sign in</NuxtLink>
      </div>
    </form>

    <p v-if="errorMessage" role="alert" class="mt-4 text-error">{{ errorMessage }}</p>
  </UCard>
</template>

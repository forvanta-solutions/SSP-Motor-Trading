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

definePageMeta({ layout: false })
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
  <V1AuthCard title="Set up authenticator" description="Admin and CEO accounts sign in with a six-digit code from an authenticator app.">
    <div v-if="complete" class="login-form">
      <p class="account-reset-success" role="status">Authenticator setup is complete. Wait for the next code before signing in.</p>
      <NuxtLink to="/sign-in?next=recovery-codes" class="auth-card-button">Sign in</NuxtLink>
    </div>
    <form v-else-if="secret" class="login-form" @submit.prevent="confirmSetup">
      <p class="auth-card-note">Add a time-based account in your authenticator app using this private setup key.</p>
      <code class="auth-card-secret">{{ secret }}</code>
      <label>Six-digit authenticator code<input v-model="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></label>
      <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
      <button type="submit" :disabled="busy">{{ busy ? 'Confirming…' : 'Confirm setup' }}</button>
      <button type="button" class="auth-card-secondary" :disabled="busy" @click="clearSetup">Start again</button>
    </form>
    <form v-else class="login-form" @submit.prevent="startSetup">
      <label>Username<input v-model="username" autocomplete="username" maxlength="64" required></label>
      <label>Password<input v-model="password" type="password" autocomplete="current-password" maxlength="128" required></label>
      <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
      <button type="submit" :disabled="busy">{{ busy ? 'Starting…' : 'Begin setup' }}</button>
    </form>
  </V1AuthCard>
</template>

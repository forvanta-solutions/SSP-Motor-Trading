<script setup lang="ts">
import '~/assets/css/v1-staff.css'
import { recoveryCodePattern, signInSchema } from '../../shared/validation/sign-in'

const route = useRoute()
const username = ref('')
const password = ref('')
const secondFactor = ref('')
const submitting = ref(false)
const errorMessage = ref('')

definePageMeta({ layout: false })
useSeoMeta({ title: 'Sign in', robots: 'noindex, nofollow' })

async function submitSignIn() {
  if (submitting.value) {
    return
  }

  errorMessage.value = ''
  const code = secondFactor.value.trim()
  const factor = code
    ? (recoveryCodePattern.test(code) ? { recoveryCode: code } : { totpCode: code })
    : {}
  const parsed = signInSchema.safeParse({
    username: username.value.trim(),
    password: password.value,
    ...factor,
  })

  if (!parsed.success) {
    errorMessage.value = 'Check your username, password, and second-factor code.'
    return
  }

  submitting.value = true

  try {
    await $fetch('/api/auth/login', { method: 'POST', body: parsed.data })
    password.value = ''
    secondFactor.value = ''
    const accountPages = {
      'recovery-codes': '/account/recovery-codes',
      'accounts': '/account/accounts',
    } as const

    const next = route.query.next
    // Only follow same-site paths so the sign-in page cannot be used as an open redirect.
    const destination = next === 'recovery-codes' || next === 'accounts'
      ? accountPages[next]
      : typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\')
        ? next
        : '/account/profile'
    await navigateTo(destination)
  } catch {
    errorMessage.value = 'Sign-in failed. Check your credentials and use a fresh code.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="v1-staff staff-login-page">
    <main class="auth-card">
      <NuxtLink to="/" class="brand-logo-link login-logo" aria-label="SSP Motor Trading home">
        <img src="/brand/ssp-logo.webp" srcset="/brand/ssp-logo.webp 1x, /brand/ssp-logo@2x.webp 2x" alt="SSP Motor Trading" width="150" height="71">
      </NuxtLink>
      <p class="eyebrow">SSP · Staff portal</p>
      <h1>Sign in</h1>
      <p class="description">Use the account provided by your administrator.</p>
      <p v-if="route.query.passwordChanged === '1'" class="account-reset-success" role="status">Your password is set. Sign in with your new password.</p>
      <form class="login-form" method="post" @submit.prevent="submitSignIn">
        <label>Username<input v-model="username" name="username" autocomplete="username" maxlength="64" required></label>
        <label>Password<input v-model="password" name="password" type="password" autocomplete="current-password" maxlength="128" required></label>
        <label><span>Authenticator or recovery code <span class="login-optional">(Admin and CEO only)</span></span><input v-model="secondFactor" name="secondFactor" autocomplete="one-time-code" maxlength="35" spellcheck="false"></label>
        <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
        <button type="submit" :disabled="submitting">{{ submitting ? 'Signing in…' : 'Sign in securely' }}</button>
      </form>
      <div class="login-links">
        <NuxtLink class="back-link" to="/forgot-password">Forgot your password?</NuxtLink>
        <NuxtLink class="back-link" to="/setup-authenticator">Set up authenticator</NuxtLink>
        <a class="back-link" href="/">← Back to public website</a>
      </div>
    </main>
  </div>
</template>

<style>
.v1-staff.staff-login-page { min-height: 100vh; padding: 1px 0; line-height: normal; }
.v1-staff .login-links { display: flex; flex-wrap: wrap; column-gap: 1.25rem; }
.v1-staff .auth-card h1 { font-weight: 700; }
.v1-staff .login-optional { color: #626b73; font-weight: 500; }
</style>

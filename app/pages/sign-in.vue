<script setup lang="ts">
import { recoveryCodePattern, signInSchema } from '../../shared/validation/sign-in'

const route = useRoute()
const username = ref('')
const password = ref('')
const secondFactor = ref('')
const submitting = ref(false)
const errorMessage = ref('')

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
  <UCard class="mx-auto w-full max-w-md">
    <template #header>
      <h1 class="text-xl font-semibold">Sign in</h1>
    </template>

    <form class="space-y-4" @submit.prevent="submitSignIn">
      <p v-if="route.query.passwordChanged === '1'" role="status">Sign in with your new password.</p>
      <UFormField label="Username" required>
        <UInput v-model="username" class="w-full" autocomplete="username" :maxlength="64" required />
      </UFormField>
      <UFormField label="Password" required>
        <UInput
          v-model="password"
          class="w-full"
          type="password"
          autocomplete="current-password"
          :maxlength="128"
          required
        />
      </UFormField>
      <UFormField label="Authenticator or recovery code" hint="Required for Admin and CEO">
        <UInput
          v-model="secondFactor"
          class="w-full"
          autocomplete="one-time-code"
          :maxlength="35"
          :spellcheck="false"
        />
      </UFormField>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      <div class="flex flex-wrap items-center gap-3">
        <UButton type="submit" :loading="submitting" :disabled="submitting">Sign in</UButton>
        <NuxtLink to="/forgot-password" class="text-sm text-primary underline">Forgot password?</NuxtLink>
        <NuxtLink to="/setup-authenticator" class="text-sm text-primary underline">Set up authenticator</NuxtLink>
      </div>
    </form>
  </UCard>
</template>

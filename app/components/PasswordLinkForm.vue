<script setup lang="ts">
import { hasMinimumPasswordLength, minimumPasswordLength, passwordLinkSchema } from '../../shared/validation/password-link'

const props = defineProps<{
  title: string
  endpoint: '/api/auth/activate-invitation' | '/api/auth/reset-password'
  waitingMessage: string
  missingLinkMessage: string
  successMessage: string
  failureMessage: string
  submitLabel: string
}>()

const token = ref('')
const password = ref('')
const confirmation = ref('')
const ready = ref(false)
const submitting = ref(false)
const completed = ref(false)
const errorMessage = ref('')

onMounted(() => {
  const fragment = window.location.hash.slice(1)
  const value = new URLSearchParams(fragment).get('token') ?? ''

  if (fragment) {
    window.history.replaceState(window.history.state, '', window.location.pathname)
  }

  token.value = /^[0-9a-f]{64}$/.test(value) ? value : ''
  ready.value = true
})

async function submitPassword() {
  if (submitting.value) {
    return
  }

  errorMessage.value = ''
  const input = passwordLinkSchema.safeParse({
    token: token.value,
    password: password.value,
    confirmation: confirmation.value,
  })

  if (!input.success || !hasMinimumPasswordLength(password.value)) {
    errorMessage.value = `Use at least ${minimumPasswordLength} characters and enter the same password twice.`
    return
  }

  submitting.value = true

  try {
    await $fetch(props.endpoint, { method: 'POST', body: input.data })
    completed.value = true
    token.value = ''
    password.value = ''
    confirmation.value = ''
  } catch {
    errorMessage.value = props.failureMessage
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <UCard class="mx-auto w-full max-w-md">
    <template #header>
      <h1 class="text-xl font-semibold">{{ title }}</h1>
    </template>

    <p v-if="completed" role="status">{{ successMessage }}</p>
    <p v-else-if="!ready" role="status">{{ waitingMessage }}</p>
    <p v-else-if="!token" role="status">{{ missingLinkMessage }}</p>

    <form v-else class="space-y-4" @submit.prevent="submitPassword">
      <UFormField label="New password" :hint="`At least ${minimumPasswordLength} characters`" required>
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
        {{ submitLabel }}
      </UButton>
    </form>
  </UCard>
</template>

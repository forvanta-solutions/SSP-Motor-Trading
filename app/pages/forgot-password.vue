<script setup lang="ts">
import { passwordResetRequestSchema } from '../../shared/validation/password-reset-request'

const email = ref('')
const submitting = ref(false)
const reply = ref('')
const errorMessage = ref('')

definePageMeta({ layout: false })
useSeoMeta({ title: 'Forgot your password?', robots: 'noindex, nofollow' })

async function submitRequest() {
  if (submitting.value) {
    return
  }

  errorMessage.value = ''
  const input = passwordResetRequestSchema.safeParse({ email: email.value })

  if (!input.success) {
    errorMessage.value = 'Enter a valid email address.'
    return
  }

  submitting.value = true

  try {
    const result = await $fetch<{ message: string }>('/api/auth/request-password-reset', {
      method: 'POST',
      body: input.data,
    })
    reply.value = result.message
    email.value = ''
  } catch {
    errorMessage.value = 'The reset request could not be submitted. Try again later.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <V1AuthCard title="Reset your password" description="Enter your account email. For privacy, the confirmation is the same whether or not it matches an active account.">
    <p v-if="reply" class="account-reset-success" role="status">{{ reply }}</p>
    <form v-else class="login-form" @submit.prevent="submitRequest">
      <label>Email<input v-model="email" type="email" autocomplete="email" maxlength="254" required></label>
      <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
      <button type="submit" :disabled="submitting">{{ submitting ? 'Sending…' : 'Send reset link' }}</button>
    </form>
  </V1AuthCard>
</template>

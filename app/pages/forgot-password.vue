<script setup lang="ts">
import { passwordResetRequestSchema } from '../../shared/validation/password-reset-request'

const email = ref('')
const submitting = ref(false)
const reply = ref('')
const errorMessage = ref('')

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
  <UCard class="mx-auto w-full max-w-md">
    <template #header>
      <h1 class="text-xl font-semibold">Forgot your password?</h1>
    </template>

    <p v-if="reply" role="status">{{ reply }}</p>

    <form v-else class="space-y-4" @submit.prevent="submitRequest">
      <UFormField label="Account email" required>
        <UInput
          v-model="email"
          class="w-full"
          type="email"
          autocomplete="email"
          :maxlength="254"
          required
        />
      </UFormField>

      <p v-if="errorMessage" class="text-error" role="alert">{{ errorMessage }}</p>
      <UButton type="submit" :loading="submitting" :disabled="submitting">
        Request reset link
      </UButton>
    </form>
  </UCard>
</template>

<script setup lang="ts">
import { z } from 'zod'
import { customerIdentitySchema } from '../../../shared/validation/customer-identity'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Register customer', robots: 'noindex, nofollow' })

const { data: session, status } = useFetch('/api/auth/session', {
  key: 'account-layout-session',
  server: false,
})
const canRegister = computed(() => ['ceo', 'manager', 'staff'].includes(session.value?.role ?? ''))
const identityTypes = [
  { label: 'NIC', value: 'nic' },
  { label: 'Passport', value: 'passport' },
]

function emptyDraft() {
  return { name: '', phone: '', email: '', identityType: '', identityNumber: '', address: '' }
}

const draft = reactive(emptyDraft())
const saving = ref(false)
const reference = ref('')
const errorMessage = ref('')
const fieldErrors = ref<Partial<Record<keyof typeof draft, string>>>({})

async function register() {
  if (!canRegister.value || saving.value || reference.value) return

  fieldErrors.value = {}
  errorMessage.value = ''
  const input = customerIdentitySchema.safeParse(draft)
  if (!input.success) {
    const errors = z.flattenError(input.error).fieldErrors
    fieldErrors.value = {
      name: errors.name?.[0],
      phone: errors.phone?.[0],
      email: errors.email?.[0],
      identityType: errors.identityType ? 'Select NIC or passport.' : undefined,
      identityNumber: errors.identityNumber?.[0],
      address: errors.address?.[0],
    }
    return
  }

  saving.value = true
  try {
    const customer = await $fetch('/api/customers', { method: 'POST', body: input.data, retry: 0 })
    Object.assign(draft, emptyDraft())
    reference.value = customer.reference
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    errorMessage.value = code === 409
      ? 'A customer already exists with these details. Find and link the existing record.'
      : 'Could not confirm registration. Check your session and verify whether the customer was saved before retrying.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="mx-auto max-w-xl px-4 py-10">
    <UCard>
      <template #header>
        <h1 class="text-xl font-semibold">Register customer</h1>
      </template>
      <NuxtLink v-if="canRegister" to="/customers" class="mb-4 inline-block text-primary underline">Find an existing customer</NuxtLink>
      <p v-if="status === 'pending' || status === 'idle'" role="status">Checking access…</p>
      <div v-else-if="!canRegister" class="space-y-3">
        <p role="alert">Customer registration requires CEO, Manager, or Staff access.</p>
        <UButton v-if="!session" to="/sign-in">Sign in</UButton>
      </div>
      <div v-else-if="reference" class="space-y-4">
        <p role="status">Customer registered as <strong>{{ reference }}</strong>.</p>
        <UButton @click="reference = ''">Register another customer</UButton>
      </div>
      <form v-else class="space-y-4" @submit.prevent="register">
        <fieldset class="space-y-4" :disabled="saving">
          <UFormField label="Full name" :error="fieldErrors.name" required>
            <UInput v-model="draft.name" class="w-full" :maxlength="150" required />
          </UFormField>
          <UFormField label="Phone" :error="fieldErrors.phone" required>
            <UInput v-model="draft.phone" class="w-full" type="tel" :maxlength="40" required />
          </UFormField>
          <UFormField label="Email" :error="fieldErrors.email" required>
            <UInput v-model="draft.email" class="w-full" type="email" :maxlength="254" required />
          </UFormField>
          <UFormField label="Identity type" :error="fieldErrors.identityType" required>
            <USelect v-model="draft.identityType" :items="identityTypes" placeholder="Select NIC or passport" class="w-full" required />
          </UFormField>
          <UFormField label="Identity number" :error="fieldErrors.identityNumber" required>
            <UInput v-model="draft.identityNumber" class="w-full" :maxlength="64" :spellcheck="false" required />
          </UFormField>
          <UFormField label="Address" :error="fieldErrors.address">
            <UTextarea v-model="draft.address" class="w-full" :maxlength="500" />
          </UFormField>
          <UButton type="submit" :loading="saving" :disabled="saving">Register customer</UButton>
        </fieldset>
        <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      </form>
    </UCard>
  </main>
</template>

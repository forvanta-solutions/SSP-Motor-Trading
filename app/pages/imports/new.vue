<script setup lang="ts">
import { createCompanyStockImportSchema } from '../../../shared/validation/vehicle-import'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'New company-stock import', robots: 'noindex, nofollow' })

const { data: session, status } = await useFetch('/api/auth/session', {
  key: 'account-layout-session',
  server: false,
})
const canCreate = computed(() => session.value?.role === 'ceo' || session.value?.role === 'staff')
const vehicleRequirements = ref('')
const saving = ref(false)
const reference = ref('')
const fieldError = ref('')
const saveError = ref('')

onBeforeRouteLeave(() => {
  if (saving.value) return false
  if (vehicleRequirements.value.trim() && !reference.value) {
    return window.confirm('Leave this page and discard your unsaved import draft?')
  }
})

async function submit() {
  if (!canCreate.value || saving.value || reference.value) return

  fieldError.value = ''
  saveError.value = ''
  const input = createCompanyStockImportSchema.safeParse({
    type: 'company_stock',
    vehicleRequirements: vehicleRequirements.value,
  })
  if (!input.success) {
    fieldError.value = 'Enter vehicle requirements of up to 2,000 characters.'
    return
  }

  saving.value = true
  try {
    const draft = await $fetch('/api/imports', { method: 'POST', body: input.data, retry: 0 })
    reference.value = draft.reference
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    saveError.value = code === 401 || code === 403
      ? 'Your session does not allow import creation. Sign in with a CEO or Staff account.'
      : 'Could not confirm that the draft was saved. Check with your team before retrying.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UContainer class="max-w-2xl py-8">
    <UCard>
      <template #header>
        <h1 class="text-xl font-semibold">New company-stock import</h1>
      </template>
      <p v-if="status === 'idle' || status === 'pending'" role="status">Checking access…</p>
      <p v-else-if="!canCreate" role="alert">
        Sign in with a CEO or Staff account to create imports.
      </p>
      <p v-else-if="reference" role="status">
        Import draft created as <strong>{{ reference }}</strong>.
      </p>
      <form v-else class="space-y-4" @submit.prevent="submit">
        <UFormField label="Vehicle requirements" :error="fieldError || undefined" required>
          <UTextarea v-model="vehicleRequirements" class="w-full" :maxlength="2000" :disabled="saving" required />
        </UFormField>
        <p v-if="saveError" role="alert" class="text-error">{{ saveError }}</p>
        <UButton type="submit" :loading="saving" :disabled="saving">Create draft</UButton>
      </form>
      <template v-if="canCreate" #footer>
        <UButton v-if="reference" to="/imports" variant="outline">View import drafts</UButton>
        <UButton v-else to="/imports/customer-specific/new" variant="outline">Create a customer-specific import</UButton>
      </template>
    </UCard>
  </UContainer>
</template>

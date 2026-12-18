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
  <main class="v1-page workspace-page reservation-single">
    <NuxtLink to="/imports" class="workspace-back">← Back to import directory</NuxtLink>
    <section class="reservation-form import-form" aria-labelledby="import-new-heading">
      <div class="reservation-form-heading">
        <p class="eyebrow">IMPORT OPERATIONS</p>
        <h1 id="import-new-heading">New company-stock import</h1>
      </div>
      <p v-if="status === 'idle' || status === 'pending'" class="public-state" role="status">Checking access…</p>
      <p v-else-if="!canCreate" class="reservation-feedback is-error" role="alert">Sign in with a CEO or Staff account to create imports.</p>
      <p v-else-if="reference" class="reservation-feedback" role="status">
        Import draft created as <strong>{{ reference }}</strong>.
      </p>
      <form v-else class="import-form" @submit.prevent="submit">
        <label>Vehicle requirements
          <textarea v-model="vehicleRequirements" maxlength="2000" rows="5" :disabled="saving" :aria-invalid="Boolean(fieldError)" required />
        </label>
        <p v-if="fieldError" class="quotation-validation" role="alert">{{ fieldError }}</p>
        <p v-if="saveError" class="reservation-feedback is-error" role="alert">{{ saveError }}</p>
        <div class="reservation-detail-actions">
          <button type="submit" class="primary-button" :disabled="saving">{{ saving ? 'Saving…' : 'Create draft' }}</button>
        </div>
      </form>
      <div v-if="canCreate" class="reservation-detail-actions">
        <NuxtLink v-if="reference" to="/imports" class="inventory-secondary">View import drafts</NuxtLink>
        <NuxtLink v-else to="/imports/customer-specific/new" class="inventory-text-button">Create a customer-specific import instead</NuxtLink>
      </div>
    </section>
  </main>
</template>

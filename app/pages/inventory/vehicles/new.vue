<script setup lang="ts">
import { vehicleIdentitySchema } from '../../../../shared/validation/vehicle-identity'
import { listingDraft, listingPayload } from '../../../utils/vehicle-listing-fields'
import { specificationDraft, specificationPayload } from '../../../utils/vehicle-specification-fields'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Register vehicle', robots: 'noindex, nofollow' })

const { data: branches, status } = await useFetch('/api/inventory/branches', {
  key: 'vehicle-registration-branches',
  server: false,
})
const branchOptions = computed(() => (branches.value ?? []).map(branch => ({
  label: branch.name,
  value: branch.id,
})))
const identity = reactive({ branchId: '', make: '', model: '', grade: '', chassis: '', registration: '', manufactureYear: '', firstRegistrationYear: '' })
const specifications = ref(specificationDraft())
const listing = ref(listingDraft())
const saving = ref(false)
const reference = ref('')
const errorMessage = ref('')

async function submit() {
  if (saving.value || reference.value) return

  const result = vehicleIdentitySchema.safeParse({
    ...identity,
    ...specificationPayload(specifications.value),
    ...listingPayload(listing.value),
    manufactureYear: identity.manufactureYear ? Number(identity.manufactureYear) : null,
    firstRegistrationYear: identity.firstRegistrationYear ? Number(identity.firstRegistrationYear) : null,
  })
  if (!result.success) {
    errorMessage.value = 'Check the branch and vehicle identity fields.'
    return
  }

  saving.value = true
  errorMessage.value = ''
  try {
    const vehicle = await $fetch('/api/inventory/vehicles', { method: 'POST', body: result.data })
    reference.value = vehicle.reference
    clearNuxtData('operational-vehicle-list')
  } catch (error: unknown) {
    const statusCode = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    errorMessage.value = statusCode === 409
      ? 'That chassis number is already registered.'
      : 'Vehicle registration failed. Check your session and branch selection before retrying.'
  } finally {
    saving.value = false
  }
}

function registerAnother() {
  Object.assign(identity, { make: '', model: '', grade: '', chassis: '', registration: '', manufactureYear: '', firstRegistrationYear: '' })
  reference.value = ''
  specifications.value = specificationDraft()
  listing.value = listingDraft()
}
</script>

<template>
  <main class="mx-auto max-w-lg px-4 py-10">
    <UCard>
      <template #header>
        <h1 class="text-xl font-semibold">Register vehicle</h1>
      </template>

      <div v-if="reference" class="space-y-4">
        <p role="status">Vehicle registered as <strong>{{ reference }}</strong>.</p>
        <UButton @click="registerAnother">Register another vehicle</UButton>
        <UButton to="/inventory/vehicles" color="neutral" variant="outline">View inventory</UButton>
      </div>
      <p v-else-if="status === 'pending' || status === 'idle'" role="status">Loading branches…</p>
      <p v-else-if="status === 'error'" role="alert">Unable to load branches. Sign in with an authorized account.</p>
      <p v-else-if="!branchOptions.length" role="status">A branch must be configured before registering vehicles.</p>
      <form v-else class="space-y-4" @submit.prevent="submit">
        <fieldset class="space-y-4" :disabled="saving">
          <UFormField label="Branch" required>
            <USelect v-model="identity.branchId" :items="branchOptions" placeholder="Select a branch" class="w-full" required />
          </UFormField>
          <UFormField label="Make" required>
            <UInput v-model="identity.make" class="w-full" :maxlength="100" required />
          </UFormField>
          <UFormField label="Model" required>
            <UInput v-model="identity.model" class="w-full" :maxlength="100" required />
          </UFormField>
          <UFormField label="Grade">
            <UInput v-model="identity.grade" class="w-full" :maxlength="100" />
          </UFormField>
          <UFormField label="Chassis number">
            <UInput v-model="identity.chassis" class="w-full" :maxlength="100" />
          </UFormField>
          <UFormField label="Registration">
            <UInput v-model="identity.registration" class="w-full" :maxlength="100" />
          </UFormField>
          <UFormField label="Manufacture year">
            <UInput v-model="identity.manufactureYear" class="w-full" inputmode="numeric" pattern="[1-9][0-9]{3}" :maxlength="4" />
          </UFormField>
          <UFormField label="First registration year">
            <UInput v-model="identity.firstRegistrationYear" class="w-full" inputmode="numeric" pattern="[1-9][0-9]{3}" :maxlength="4" />
          </UFormField>
          <VehicleSpecificationFields v-model="specifications" />
          <VehicleListingFields v-model="listing" />
          <UButton type="submit" :loading="saving" :disabled="saving">Register vehicle</UButton>
        </fieldset>
        <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      </form>
    </UCard>
  </main>
</template>

<script setup lang="ts">
import { formatLkrMinorUnits } from '../../../../shared/money/lkr'
import { createCustomerImportSchema, defaultImportDownPaymentLkr } from '../../../../shared/validation/vehicle-import'
import type { EnquiryDetails } from '../../../../shared/types/enquiry-inbox'
import { z } from 'zod'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'New customer-specific import', robots: 'noindex, nofollow' })

const { data: session, status } = await useFetch('/api/auth/session', {
  key: 'account-layout-session',
  server: false,
})
const canCreate = computed(() => session.value?.role === 'ceo' || session.value?.role === 'staff')
const route = useRoute()
const sourceQuery = route.query.enquiryId
const sourceEnquiryId = typeof sourceQuery === 'string' && z.uuid().safeParse(sourceQuery).success
  ? sourceQuery : null
const sourceReady = ref(sourceQuery === undefined)
const sourceError = ref('')
const customer = ref<{ id: string, name: string, reference: string } | null>(null)
const initialFields = {
  vehicleRequirements: '',
  priceBasis: 'estimated' as 'fixed' | 'estimated',
  sellingPrice: '',
  advance: '',
  downPayment: defaultImportDownPaymentLkr,
  downPaymentTiming: '',
  finalSettlementSource: undefined as 'customer' | 'finance_company' | 'both' | undefined,
}
const fields = reactive({ ...initialFields })
const priceBasisOptions = [
  { label: 'Fixed', value: 'fixed' },
  { label: 'Estimated', value: 'estimated' },
] satisfies { label: string, value: typeof fields.priceBasis }[]
const settlementOptions = [
  { label: 'Customer', value: 'customer' },
  { label: 'Finance company', value: 'finance_company' },
  { label: 'Both', value: 'both' },
] satisfies { label: string, value: NonNullable<typeof fields.finalSettlementSource> }[]
const saving = ref(false)
const reference = ref('')
const errorMessage = ref('')

onMounted(async () => {
  if (sourceQuery === undefined) return
  if (!sourceEnquiryId) {
    sourceError.value = 'Invalid enquiry link.'
    return
  }
  try {
    const source = await $fetch<EnquiryDetails>(`/api/enquiries/${sourceEnquiryId}`)
    if (!source.importRequest || source.importRequest.convertedImportReference
      || !source.customerId || !source.customerName || !source.customerReference) {
      sourceError.value = 'This request must be linked to an active customer and remain unconverted.'
      return
    }
    fields.vehicleRequirements = source.importRequest.vehicleRequirements
    customer.value = { id: source.customerId, name: source.customerName, reference: source.customerReference }
    sourceReady.value = true
  } catch {
    sourceError.value = 'Could not load the linked import request.'
  }
})

const requestBody = computed(() => ({ ...fields, type: 'customer_specific' as const, customerId: customer.value?.id }))
const parsed = computed(() => createCustomerImportSchema.safeParse(requestBody.value))
const plannedBalance = computed(() => parsed.value.success
  ? formatLkrMinorUnits(parsed.value.data.finalBalanceMinor)
  : null,
)

onBeforeRouteLeave(() => {
  if (saving.value) return false
  const dirty = customer.value || Object.keys(initialFields).some(key => {
    const field = key as keyof typeof initialFields
    return fields[field] !== initialFields[field]
  })
  if (dirty && !reference.value) return window.confirm('Discard the unsaved customer import draft?')
})

async function submit() {
  if (!canCreate.value || !sourceReady.value || saving.value || reference.value) return
  errorMessage.value = ''
  if (!parsed.value.success) {
    errorMessage.value = parsed.value.error.issues[0]?.path[0] === 'downPayment'
      ? 'Enter a positive down payment that fits within the price after the advance.'
      : 'Check the customer, vehicle requirements, and payment plan.'
    return
  }

  saving.value = true
  try {
    const draft = await $fetch(sourceEnquiryId
      ? `/api/enquiries/${sourceEnquiryId}/convert-import` : '/api/imports/customer-specific', {
      method: 'POST',
      body: requestBody.value,
      retry: 0,
    })
    reference.value = draft.reference
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    errorMessage.value = code === 409
      ? 'The customer or session is no longer eligible. Check the selected customer and your session.'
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
        <h1 class="text-xl font-semibold">New customer-specific import</h1>
      </template>
      <p v-if="status === 'idle' || status === 'pending'" role="status">Checking access…</p>
      <p v-else-if="!canCreate" role="alert">Sign in with a CEO or Staff account to create imports.</p>
      <p v-else-if="sourceError" role="alert">{{ sourceError }}</p>
      <SspWheelLoader v-else-if="!sourceReady" inline label="Loading import request…" />
      <p v-else-if="reference" role="status">Import draft created as <strong>{{ reference }}</strong>.</p>
      <div v-else class="space-y-5">
        <fieldset :disabled="saving">
          <legend class="mb-2 font-semibold">Registered customer</legend>
          <ActiveCustomerPicker v-model="customer" />
        </fieldset>
        <form v-if="customer" @submit.prevent="submit">
          <fieldset class="grid gap-4 sm:grid-cols-2" :disabled="saving">
            <UFormField class="sm:col-span-2" label="Vehicle requirements" required>
              <UTextarea v-model="fields.vehicleRequirements" class="w-full" :maxlength="2000" required />
            </UFormField>
            <UFormField label="Price basis" required>
              <USelect v-model="fields.priceBasis" :items="priceBasisOptions" />
            </UFormField>
            <UFormField label="Selling price (LKR)" required>
              <UInput v-model="fields.sellingPrice" inputmode="decimal" :maxlength="17" required />
            </UFormField>
            <UFormField label="Advance (LKR)" required>
              <UInput v-model="fields.advance" inputmode="decimal" :maxlength="17" required />
            </UFormField>
            <UFormField label="Down payment (LKR)" required>
              <UInput v-model="fields.downPayment" inputmode="decimal" :maxlength="17" required />
            </UFormField>
            <UFormField label="Agreed down payment timing" required>
              <UInput v-model="fields.downPaymentTiming" :maxlength="500" required />
            </UFormField>
            <UFormField label="Final settlement source" required>
              <USelect v-model="fields.finalSettlementSource" :items="settlementOptions" placeholder="Select a source" />
            </UFormField>
          </fieldset>
          <p v-if="plannedBalance !== null" class="mt-4" role="status">Planned final balance: LKR {{ plannedBalance }}</p>
          <p v-if="errorMessage" class="mt-4 text-error" role="alert">{{ errorMessage }}</p>
          <UButton class="mt-4" type="submit" :loading="saving" :disabled="saving">Create draft</UButton>
        </form>
      </div>
      <template v-if="reference" #footer>
        <UButton :to="{ path: '/imports', query: { type: 'customer_specific' } }" variant="outline">View customer-specific drafts</UButton>
      </template>
    </UCard>
  </UContainer>
</template>

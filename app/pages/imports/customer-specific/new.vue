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
  <main class="v1-page workspace-page reservation-single">
    <NuxtLink :to="{ path: '/imports', query: { type: 'customer_specific' } }" class="workspace-back">← Back to import directory</NuxtLink>
    <section class="reservation-form import-form" aria-labelledby="import-customer-heading">
      <div class="reservation-form-heading">
        <p class="eyebrow">CUSTOMER ORDER</p>
        <h1 id="import-customer-heading">New customer-specific import</h1>
      </div>
      <p v-if="status === 'idle' || status === 'pending'" class="public-state" role="status">Checking access…</p>
      <p v-else-if="!canCreate" class="reservation-feedback is-error" role="alert">Sign in with a CEO or Staff account to create imports.</p>
      <p v-else-if="sourceError" class="reservation-feedback is-error" role="alert">{{ sourceError }}</p>
      <p v-else-if="!sourceReady" class="public-state"><SspWheelLoader inline label="Loading import request…" /></p>
      <div v-else-if="reference" class="reservation-feedback" role="status">
        Import draft created as <strong>{{ reference }}</strong>.
        <NuxtLink :to="{ path: '/imports', query: { type: 'customer_specific' } }" class="reservation-link">View customer-specific drafts</NuxtLink>
      </div>
      <template v-else>
        <fieldset :disabled="saving">
          <legend class="import-legend">Registered customer</legend>
          <ActiveCustomerPicker v-model="customer" />
        </fieldset>
        <form v-if="customer" class="import-form" @submit.prevent="submit">
          <fieldset class="import-edit-grid" :disabled="saving">
            <label class="import-wide">Vehicle requirements
              <textarea v-model="fields.vehicleRequirements" maxlength="2000" rows="4" required />
            </label>
            <label>Price basis
              <select v-model="fields.priceBasis" required>
                <option v-for="option in priceBasisOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
              </select>
            </label>
            <label>Selling price (LKR)
              <input v-model="fields.sellingPrice" inputmode="decimal" maxlength="17" required>
            </label>
            <label>Advance (LKR)
              <input v-model="fields.advance" inputmode="decimal" maxlength="17" required>
            </label>
            <label>Down payment (LKR)
              <input v-model="fields.downPayment" inputmode="decimal" maxlength="17" required>
            </label>
            <label>Agreed down payment timing
              <input v-model="fields.downPaymentTiming" maxlength="500" required>
            </label>
            <label>Final settlement source
              <select v-model="fields.finalSettlementSource" required>
                <option :value="undefined" disabled>Select a source</option>
                <option v-for="option in settlementOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
              </select>
            </label>
          </fieldset>
          <div v-if="plannedBalance !== null" class="quotation-total-preview" role="status">
            <span>Planned final balance</span>
            <strong>LKR {{ plannedBalance }}</strong>
          </div>
          <p v-if="errorMessage" class="reservation-feedback is-error" role="alert">{{ errorMessage }}</p>
          <div class="reservation-detail-actions">
            <button type="submit" class="primary-button" :disabled="saving">{{ saving ? 'Saving…' : 'Create draft' }}</button>
          </div>
        </form>
      </template>
    </section>
  </main>
</template>

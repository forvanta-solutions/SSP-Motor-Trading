<script setup lang="ts">
import { defaultDownPaymentLkr, formatLkrMinorUnits } from '../../../shared/money/lkr'
import { formatColomboDateInput } from '../../../shared/time/colombo'
import { createQuotationDraftSchema } from '../../../shared/validation/quotation'

definePageMeta({ layout: 'account', key: route => route.fullPath })
const route = useRoute()
const revisionId = typeof route.query.revise === 'string' ? route.query.revise : ''
useSeoMeta({ title: revisionId ? 'Revise quotation' : 'New quotation', robots: 'noindex, nofollow' })

const { data: session, status } = await useFetch('/api/auth/session', {
  key: 'account-layout-session',
  server: false,
})
const canCreate = computed(() => ['ceo', 'manager', 'staff'].some(role => role === session.value?.role))
const { data: originalQuote, status: originalStatus } = await useFetch(
  `/api/quotations/${encodeURIComponent(revisionId)}` as const,
  { method: 'GET', server: false, immediate: Boolean(revisionId) },
)
const type = ref<'local' | 'import'>('local')
const typeOptions = [
  { label: 'Local vehicle', value: 'local' },
  { label: 'Import requirements', value: 'import' },
] satisfies { label: string, value: typeof type.value }[]
const priceOptions: { label: string, value: 'fixed' | 'estimated' }[] = [
  { label: 'Fixed', value: 'fixed' }, { label: 'Estimated', value: 'estimated' },
]
const settlementOptions: { label: string, value: 'customer' | 'finance_company' | 'both' }[] = [
  { label: 'Customer', value: 'customer' }, { label: 'Finance company', value: 'finance_company' }, { label: 'Both', value: 'both' },
]
const customer = ref<{ id: string, name: string, reference: string } | null>(null)
const vehicle = ref<{ id: string, reference: string, make: string, model: string, grade: string | null, approvedPriceMinor: number | null } | null>(null)
const initialFields = {
  priceBasis: 'fixed' as 'fixed' | 'estimated',
  vehicleRequirements: '',
  quotedPrice: '',
  validThrough: '',
  advance: '',
  downPayment: defaultDownPaymentLkr,
  downPaymentTiming: '',
  finalSettlementSource: undefined as 'customer' | 'finance_company' | 'both' | undefined,
  warranty: '',
  deliveryEstimate: '',
  terms: '',
}
const fields = reactive({ ...initialFields })
const baseQuote = shallowRef<NonNullable<typeof originalQuote.value> | null>(null)
let baseType: 'local' | 'import' = 'local'
watch(originalQuote, (quote) => {
  if (!revisionId || !quote || baseQuote.value) return
  baseQuote.value = quote
  baseType = quote.type
  type.value = quote.type
  Object.assign(initialFields, {
    priceBasis: quote.priceBasis,
    vehicleRequirements: quote.vehicleRequirements ?? '',
    quotedPrice: formatLkrMinorUnits(quote.quotedPriceMinor),
    validThrough: formatColomboDateInput(quote.expiresAt - 1),
    advance: quote.type === 'import' ? formatLkrMinorUnits(quote.advanceMinor) : '',
    downPayment: formatLkrMinorUnits(quote.downPaymentMinor),
    downPaymentTiming: quote.downPaymentTiming,
    finalSettlementSource: quote.finalSettlementSource,
    warranty: quote.warranty ?? '',
    deliveryEstimate: quote.deliveryEstimate ?? '',
    terms: quote.terms ?? '',
  })
  Object.assign(fields, initialFields)
}, { immediate: true })
const saving = ref(false)
const reference = ref('')
const savedRevision = ref<number | null>(null)
const reloadRequired = ref(false)
const errorMessage = ref('')
const today = formatColomboDateInput(Date.now())

const body = computed(() => {
  const { priceBasis, vehicleRequirements, advance, ...common } = fields
  const terms = { ...common, customerId: baseQuote.value?.customerId ?? customer.value?.id }
  return type.value === 'local'
    ? { ...terms, type: 'local', vehicleId: baseQuote.value?.vehicleId ?? vehicle.value?.id, priceBasis: 'fixed' }
    : { ...terms, type: 'import', priceBasis, vehicleRequirements, advance }
})
const plannedBalance = computed(() => {
  const parsed = createQuotationDraftSchema().safeParse(body.value)
  return parsed.success ? formatLkrMinorUnits(parsed.data.finalBalanceMinor) : null
})

onBeforeRouteLeave(() => {
  if (saving.value) return false
  const dirty = customer.value || vehicle.value || type.value !== baseType
    || (Object.keys(initialFields) as (keyof typeof initialFields)[]).some(key => fields[key] !== initialFields[key])
  if (dirty && !reference.value) return window.confirm('Discard the unsaved quotation draft?')
})

async function submit() {
  if (!canCreate.value || saving.value || reference.value || reloadRequired.value) return
  errorMessage.value = ''
  const parsed = createQuotationDraftSchema().safeParse(body.value)
  if (!parsed.success) {
    errorMessage.value = parsed.error.issues[0]?.path[0] === 'downPayment'
      ? 'Enter a down payment that fits within the quoted price after any advance.'
      : 'Check the customer, vehicle, validity date, and payment plan.'
    return
  }

  saving.value = true
  try {
    const original = baseQuote.value
    if (revisionId && original) {
      const revision = await $fetch(`/api/quotations/${original.id}/revisions`, {
        method: 'POST', body: { previousRevision: original.revision, draft: body.value }, retry: 0,
      })
      savedRevision.value = revision.revision
      reference.value = original.reference
    } else if (!revisionId) {
      const draft = await $fetch('/api/quotations', { method: 'POST', body: body.value, retry: 0 })
      reference.value = draft.reference
    }
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (revisionId && code !== 400) {
      reloadRequired.value = true
      errorMessage.value = 'Return to the quotation and check its latest revision before trying again.'
    } else {
      errorMessage.value = code === 409
        ? 'Check that the customer and vehicle are eligible and the validity date is current.'
        : 'Could not confirm the draft was saved. Check with your team before trying again.'
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="v1-page quotation-page">
    <NuxtLink :to="revisionId ? `/quotations/${revisionId}` : '/quotations'" class="workspace-back">
      ← {{ revisionId ? 'Back to quotation' : 'Back to quotations' }}
    </NuxtLink>
    <section class="quotation-editor" aria-labelledby="quotation-editor-heading">
      <div class="quotation-editor-heading">
        <div>
          <p class="eyebrow">{{ revisionId ? 'REVISE QUOTATION' : 'NEW CUSTOMER QUOTATION' }}</p>
          <h3 id="quotation-editor-heading">{{ revisionId ? 'Revise quotation' : 'Create quotation' }}</h3>
          <span class="quotation-status is-draft">Draft</span>
        </div>
      </div>
      <p v-if="status === 'idle' || status === 'pending'" class="public-state" role="status">Checking access…</p>
      <p v-else-if="!canCreate" class="reservation-feedback is-error" role="alert">Sign in as CEO, Manager, or Staff to create quotations.</p>
      <div v-else-if="reference" class="reservation-feedback" role="status">
        <template v-if="savedRevision">Draft revision {{ savedRevision }} created for <strong>{{ reference }}</strong>.</template>
        <template v-else>Quotation draft created as <strong>{{ reference }}</strong>.</template>
        <NuxtLink :to="revisionId ? `/quotations/${revisionId}` : '/quotations'" class="reservation-link">
          {{ revisionId ? 'Back to quotation' : 'View quotations' }}
        </NuxtLink>
      </div>
      <p v-else-if="revisionId && (originalStatus === 'idle' || originalStatus === 'pending')" class="public-state"><SspWheelLoader inline label="Loading quotation…" /></p>
      <p v-else-if="revisionId && !baseQuote" class="reservation-feedback is-error" role="alert">Could not load the quotation to revise.</p>
      <template v-else>
        <div v-if="baseQuote" class="quotation-form-section">
          <h4>Customer and vehicle</h4>
          <dl class="record-facts">
            <div><dt>Quotation</dt><dd>{{ baseQuote.reference }}<small>Based on revision {{ baseQuote.revision }}</small></dd></div>
            <div><dt>Customer</dt><dd>{{ baseQuote.customerName }}<small>{{ baseQuote.customerReference }}</small></dd></div>
            <div v-if="baseQuote.vehicleReference"><dt>Vehicle</dt><dd>{{ baseQuote.vehicleReference }}</dd></div>
          </dl>
        </div>
        <fieldset v-else class="quotation-form-section" :disabled="saving">
          <h4>Customer and vehicle</h4>
          <div class="quotation-fields-grid">
            <label class="quotation-wide">Quotation type
              <select v-model="type">
                <option v-for="option in typeOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
              </select>
            </label>
            <div class="quotation-wide"><ActiveCustomerPicker v-model="customer" /></div>
            <div v-if="type === 'local'" class="quotation-wide"><TransactionVehiclePicker v-model="vehicle" purpose="quotation" /></div>
          </div>
        </fieldset>
        <form v-if="baseQuote || (customer && (type === 'import' || vehicle))" class="quotation-editor-fields" @submit.prevent="submit">
          <fieldset class="quotation-form-section" :disabled="saving || reloadRequired">
            <h4>Price and payment</h4>
            <div class="quotation-fields-grid">
              <template v-if="type === 'import'">
                <label class="quotation-wide">Vehicle requirements
                  <textarea v-model="fields.vehicleRequirements" maxlength="2000" rows="3" required />
                </label>
                <label>Price basis
                  <select v-model="fields.priceBasis" required>
                    <option v-for="option in priceOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
                  </select>
                </label>
                <label>Advance (LKR)
                  <input v-model="fields.advance" inputmode="decimal" maxlength="17" required>
                </label>
              </template>
              <label>Quoted price (LKR)
                <input v-model="fields.quotedPrice" inputmode="decimal" maxlength="17" required>
              </label>
              <label>Valid through <small>Sri Lanka date</small>
                <input v-model="fields.validThrough" type="date" :min="today" required>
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
              <div v-if="plannedBalance !== null" class="quotation-total-preview" role="status">
                <span>Planned final balance</span>
                <strong>LKR {{ plannedBalance }}</strong>
              </div>
            </div>
          </fieldset>
          <fieldset class="quotation-form-section" :disabled="saving || reloadRequired">
            <h4>Warranty, delivery and terms</h4>
            <div class="quotation-fields-grid">
              <label class="quotation-wide">Warranty
                <textarea v-model="fields.warranty" maxlength="2000" rows="2" />
              </label>
              <label class="quotation-wide">Delivery estimate
                <textarea v-model="fields.deliveryEstimate" maxlength="2000" rows="2" />
              </label>
              <label class="quotation-wide">Terms
                <textarea v-model="fields.terms" maxlength="2000" rows="3" />
              </label>
            </div>
          </fieldset>
          <p v-if="errorMessage" class="reservation-feedback is-error" role="alert">{{ errorMessage }}</p>
          <div v-if="!reloadRequired" class="quotation-editor-actions">
            <NuxtLink :to="revisionId ? `/quotations/${revisionId}` : '/quotations'" class="inventory-secondary">Cancel</NuxtLink>
            <button type="submit" class="primary-button" :disabled="saving">
              {{ saving ? 'Saving…' : revisionId ? 'Save draft revision' : 'Create draft' }}
            </button>
          </div>
        </form>
      </template>
    </section>
  </main>
</template>

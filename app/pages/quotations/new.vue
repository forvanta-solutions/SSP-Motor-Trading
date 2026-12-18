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
  <UContainer class="max-w-3xl py-8">
    <UCard>
      <template #header>
        <h1 class="text-xl font-semibold">{{ revisionId ? 'Revise quotation' : 'New quotation' }}</h1>
      </template>
      <p v-if="status === 'idle' || status === 'pending'" role="status">Checking access…</p>
      <p v-else-if="!canCreate" role="alert">Sign in as CEO, Manager, or Staff to create quotations.</p>
      <p v-else-if="reference" role="status">
        <template v-if="savedRevision">Draft revision {{ savedRevision }} created for <strong>{{ reference }}</strong>.</template>
        <template v-else>Quotation draft created as <strong>{{ reference }}</strong>.</template>
      </p>
      <SspWheelLoader v-else-if="revisionId && (originalStatus === 'idle' || originalStatus === 'pending')" inline label="Loading quotation…" />
      <p v-else-if="revisionId && !baseQuote" role="alert">Could not load the quotation to revise.</p>
      <div v-else class="space-y-5">
        <div v-if="baseQuote" class="space-y-1">
          <p class="font-medium">{{ baseQuote.reference }} · Based on revision {{ baseQuote.revision }}</p>
          <p>{{ baseQuote.customerName }} · {{ baseQuote.customerReference }}</p>
          <p v-if="baseQuote.vehicleReference">{{ baseQuote.vehicleReference }}</p>
        </div>
        <fieldset v-else class="space-y-4" :disabled="saving">
          <UFormField label="Quotation type">
            <USelect v-model="type" :items="typeOptions" />
          </UFormField>
          <ActiveCustomerPicker v-model="customer" />
          <TransactionVehiclePicker v-if="type === 'local'" v-model="vehicle" purpose="quotation" />
        </fieldset>
        <form v-if="baseQuote || (customer && (type === 'import' || vehicle))" @submit.prevent="submit">
          <fieldset class="grid gap-4 sm:grid-cols-2" :disabled="saving || reloadRequired">
            <template v-if="type === 'import'">
              <UFormField label="Vehicle requirements" class="sm:col-span-2" required>
                <UTextarea v-model="fields.vehicleRequirements" class="w-full" :maxlength="2000" required />
              </UFormField>
              <UFormField label="Price basis" required>
                <USelect v-model="fields.priceBasis" :items="priceOptions" />
              </UFormField>
              <UFormField label="Advance (LKR)" required>
                <UInput v-model="fields.advance" inputmode="decimal" :maxlength="17" required />
              </UFormField>
            </template>
            <UFormField label="Quoted price (LKR)" required>
              <UInput v-model="fields.quotedPrice" inputmode="decimal" :maxlength="17" required />
            </UFormField>
            <UFormField label="Valid through" hint="Sri Lanka date" required>
              <UInput v-model="fields.validThrough" type="date" :min="today" required />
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
            <UFormField label="Warranty" class="sm:col-span-2">
              <UTextarea v-model="fields.warranty" class="w-full" :maxlength="2000" />
            </UFormField>
            <UFormField label="Delivery estimate" class="sm:col-span-2">
              <UTextarea v-model="fields.deliveryEstimate" class="w-full" :maxlength="2000" />
            </UFormField>
            <UFormField label="Terms" class="sm:col-span-2">
              <UTextarea v-model="fields.terms" class="w-full" :maxlength="2000" />
            </UFormField>
          </fieldset>
          <p v-if="plannedBalance !== null" class="mt-4" role="status">Planned final balance LKR {{ plannedBalance }}</p>
          <p v-if="errorMessage" class="mt-4 text-error" role="alert">{{ errorMessage }}</p>
          <UButton v-if="!reloadRequired" class="mt-4" type="submit" :loading="saving" :disabled="saving">
            {{ revisionId ? 'Save draft revision' : 'Create draft' }}
          </UButton>
        </form>
      </div>
      <template v-if="revisionId || reference" #footer>
        <UButton :to="revisionId ? `/quotations/${revisionId}` : '/quotations'" variant="outline">
          {{ revisionId ? 'Back to quotation' : 'View quotations' }}
        </UButton>
      </template>
    </UCard>
  </UContainer>
</template>

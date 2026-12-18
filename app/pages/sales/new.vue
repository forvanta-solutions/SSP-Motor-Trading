<script setup lang="ts">
import { defaultDownPaymentLkr, formatLkrMinorUnits } from '../../../shared/money/lkr'
import { businessTimeZone } from '../../../shared/time/colombo'
import { createDirectSaleDraftSchema } from '../../../shared/validation/sale'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'New sale draft', robots: 'noindex, nofollow' })

const { data: session, status } = await useFetch('/api/auth/session', {
  key: 'account-layout-session',
  server: false,
})
const canCreate = computed(() => session.value?.role === 'ceo' || session.value?.role === 'manager')
const customer = ref<{ id: string, name: string, reference: string } | null>(null)
const vehicle = ref<{
  id: string
  reference: string
  make: string
  model: string
  grade: string | null
  approvedPriceMinor: number | null
} | null>(null)
const sellingPrice = ref('')
const downPayment = ref(defaultDownPaymentLkr)
const finalSettlementSource = ref<'customer' | 'finance_company' | 'both'>()
const settlementOptions: { label: string, value: NonNullable<typeof finalSettlementSource.value> }[] = [
  { label: 'Customer', value: 'customer' },
  { label: 'Finance company', value: 'finance_company' },
  { label: 'Both', value: 'both' },
]
const saving = ref(false)
const saved = ref<{ id: string, reference: string, expiresAt: number } | null>(null)
const errorMessage = ref('')
const expiryFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: businessTimeZone,
})

watch(vehicle, (selected) => {
  const price = selected?.approvedPriceMinor
  sellingPrice.value = typeof price === 'number' ? formatLkrMinorUnits(price) : ''
})

const body = computed(() => ({
  customerId: customer.value?.id,
  vehicleId: vehicle.value?.id,
  sellingPrice: sellingPrice.value,
  downPayment: downPayment.value,
  finalSettlementSource: finalSettlementSource.value,
}))
const parsed = computed(() => createDirectSaleDraftSchema.safeParse(body.value))
const finalBalance = computed(() => parsed.value.success
  ? formatLkrMinorUnits(parsed.value.data.sellingPriceMinor - parsed.value.data.downPaymentMinor)
  : null,
)
const needsPriceApproval = computed(() => parsed.value.success
  && parsed.value.data.sellingPriceMinor !== vehicle.value?.approvedPriceMinor,
)

onBeforeRouteLeave(() => {
  if (saving.value) return false
  const dirty = customer.value || vehicle.value || sellingPrice.value
    || downPayment.value !== defaultDownPaymentLkr || finalSettlementSource.value
  if (dirty && !saved.value) return window.confirm('Discard the unsaved sale draft?')
})

async function submit() {
  if (!canCreate.value || saving.value || saved.value) return
  errorMessage.value = ''
  if (!parsed.value.success) {
    errorMessage.value = parsed.value.error.issues[0]?.path[0] === 'downPayment'
      ? 'Enter a positive down payment within the selling price.'
      : 'Check the customer, vehicle, selling price, and settlement source.'
    return
  }
  if (!window.confirm('Create this sale draft and reserve the vehicle for it?')) return

  saving.value = true
  try {
    saved.value = await $fetch('/api/sales', { method: 'POST', body: body.value, retry: 0 })
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    errorMessage.value = code === 409
      ? 'The customer or vehicle is no longer eligible. Search for it again before retrying.'
      : 'Could not confirm the draft was saved. Check with your team before trying again.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="v1-page workspace-page reservation-single">
    <NuxtLink to="/sales" class="workspace-back">← Back to sales</NuxtLink>
    <section class="reservation-form import-form" aria-labelledby="sale-new-heading">
      <div class="reservation-form-heading">
        <p class="eyebrow">DIRECT SALE</p>
        <h1 id="sale-new-heading">New direct sale draft</h1>
      </div>
      <p v-if="status === 'idle' || status === 'pending'" class="public-state" role="status">Checking access…</p>
      <p v-else-if="!canCreate" class="reservation-feedback is-error" role="alert">Sign in as CEO or Manager to create a sale draft.</p>
      <div v-else-if="saved" class="reservation-feedback" role="status">
        Sale draft created as <strong>{{ saved.reference }}</strong>. Expires {{ expiryFormatter.format(saved.expiresAt) }} (Sri Lanka time).
        <NuxtLink :to="`/sales/${saved.id}`" class="reservation-link">View sale draft</NuxtLink>
      </div>
      <template v-else>
        <fieldset :disabled="saving">
          <legend class="import-legend">Customer and vehicle</legend>
          <ActiveCustomerPicker v-model="customer" />
          <TransactionVehiclePicker v-model="vehicle" purpose="sale" />
        </fieldset>
        <form v-if="customer && vehicle" class="import-form" @submit.prevent="submit">
          <fieldset class="import-edit-grid" :disabled="saving">
            <label>Selling price (LKR)
              <input v-model="sellingPrice" inputmode="decimal" maxlength="17" required>
            </label>
            <label>Down payment (LKR)
              <input v-model="downPayment" inputmode="decimal" maxlength="17" required>
            </label>
            <label>Final settlement source
              <select v-model="finalSettlementSource" required>
                <option :value="undefined" disabled>Select a source</option>
                <option v-for="option in settlementOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
              </select>
            </label>
          </fieldset>
          <p v-if="needsPriceApproval" class="import-limitation">A different selling price requires CEO approval before confirmation.</p>
          <div v-if="finalBalance !== null" class="quotation-total-preview" role="status">
            <span>Planned final balance</span>
            <strong>LKR {{ finalBalance }}</strong>
          </div>
          <p v-if="errorMessage" class="reservation-feedback is-error" role="alert">{{ errorMessage }}</p>
          <div class="reservation-detail-actions">
            <button type="submit" class="primary-button" :disabled="saving">{{ saving ? 'Saving…' : 'Create sale draft' }}</button>
          </div>
        </form>
      </template>
    </section>
  </main>
</template>

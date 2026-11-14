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
  <UContainer class="max-w-3xl py-8">
    <UCard>
      <template #header>
        <h1 class="text-xl font-semibold">New direct sale draft</h1>
      </template>
      <p v-if="status === 'idle' || status === 'pending'" role="status">Checking access…</p>
      <p v-else-if="!canCreate" role="alert">Sign in as CEO or Manager to create a sale draft.</p>
      <div v-else-if="saved" class="space-y-2" role="status">
        <p>Sale draft created as <strong>{{ saved.reference }}</strong>.</p>
        <p>Expires {{ expiryFormatter.format(saved.expiresAt) }} (Sri Lanka time).</p>
      </div>
      <div v-else class="space-y-5">
        <fieldset class="space-y-4" :disabled="saving">
          <ActiveCustomerPicker v-model="customer" />
          <TransactionVehiclePicker v-model="vehicle" purpose="sale" />
        </fieldset>
        <form v-if="customer && vehicle" class="space-y-4" @submit.prevent="submit">
          <fieldset class="grid gap-4 sm:grid-cols-2" :disabled="saving">
            <UFormField label="Selling price (LKR)" required>
              <UInput v-model="sellingPrice" inputmode="decimal" :maxlength="17" required />
            </UFormField>
            <UFormField label="Down payment (LKR)" required>
              <UInput v-model="downPayment" inputmode="decimal" :maxlength="17" required />
            </UFormField>
            <UFormField label="Final settlement source" required>
              <USelect v-model="finalSettlementSource" :items="settlementOptions" placeholder="Select a source" />
            </UFormField>
          </fieldset>
          <p v-if="needsPriceApproval" class="text-sm">A different selling price requires CEO approval before confirmation.</p>
          <p v-if="finalBalance !== null" role="status">Planned final balance LKR {{ finalBalance }}</p>
          <p v-if="errorMessage" class="text-error" role="alert">{{ errorMessage }}</p>
          <UButton type="submit" :loading="saving" :disabled="saving">Create sale draft</UButton>
        </form>
      </div>
      <template v-if="saved" #footer>
        <UButton :to="`/sales/${saved.id}`" variant="outline">View sale draft</UButton>
      </template>
    </UCard>
  </UContainer>
</template>

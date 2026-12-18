<script setup lang="ts">
import { defaultDownPaymentLkr, formatLkrForDisplay } from '../../../shared/money/lkr'
import { businessTimeZone } from '../../../shared/time/colombo'
import { extendReservationSchema } from '../../../shared/validation/reservation'
import { convertReservationToSaleSchema } from '../../../shared/validation/sale'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Reservation details', robots: 'noindex, nofollow' })

const route = useRoute()
const endpoint = computed(() => `/api/reservations/${encodeURIComponent(String(route.params.reservationId))}` as const)
const { data: reservation, status, error, refresh } = await useFetch(endpoint, {
  method: 'GET',
  server: false,
})
const { data: session } = useNuxtData<{ role: string }>('account-layout-session')
const confirming = ref(false)
const reason = ref('')
const saving = ref(false)
const feedback = ref('')
const cancellationError = ref('')
const extension = ref<{ expectedExpiry: number, expiryDate: string, expiryTime: string, reason: string } | null>(null)
const extensionError = ref('')
const conversion = ref<{
  priceId: string
  priceMinor: number
  downPayment: string
  finalSettlementSource: 'customer' | 'finance_company' | 'both' | undefined
} | null>(null)
const conversionError = ref('')
const settlementOptions: { label: string, value: 'customer' | 'finance_company' | 'both' }[] = [
  { label: 'Customer', value: 'customer' },
  { label: 'Finance company', value: 'finance_company' },
  { label: 'Both', value: 'both' },
]
const canCancel = computed(() => status.value === 'success'
  && (session.value?.role === 'ceo' || session.value?.role === 'manager')
  && reservation.value?.status === 'active'
  && reservation.value.expiresAt > Date.now())

const staleExtension = computed(() => extension.value !== null
  && extension.value.expectedExpiry !== reservation.value?.expiresAt)
const canConvert = computed(() => canCancel.value && Boolean(reservation.value?.approvedPriceId))

function closeConversion() {
  conversion.value = null
  conversionError.value = ''
}

function startConversion() {
  const current = reservation.value
  if (!canConvert.value || saving.value || !current?.approvedPriceId || current.approvedPriceMinor === null) return

  conversion.value = {
    priceId: current.approvedPriceId,
    priceMinor: current.approvedPriceMinor,
    downPayment: defaultDownPaymentLkr,
    finalSettlementSource: undefined,
  }
  feedback.value = ''
  conversionError.value = ''
}

async function saveConversion() {
  const draft = conversion.value
  if (!draft || !canConvert.value || saving.value) return

  const body = {
    expectedApprovedPriceId: draft.priceId,
    downPayment: draft.downPayment,
    finalSettlementSource: draft.finalSettlementSource,
  }
  const input = convertReservationToSaleSchema.safeParse(body)
  if (!input.success || input.data.downPaymentMinor > draft.priceMinor) {
    conversionError.value = 'Enter a down payment within the approved price and select a final settlement source.'
    return
  }
  if (!window.confirm('Convert this reservation and transfer its vehicle allocation to a sale draft?')) return

  const currentEndpoint = endpoint.value
  saving.value = true
  conversionError.value = ''
  try {
    const sale = await $fetch(`${currentEndpoint}/convert`, { method: 'POST', body, retry: 0 })
    if (currentEndpoint !== endpoint.value) return

    closeConversion()
    feedback.value = `Reservation converted to sale draft ${sale.reference}.`
    clearNuxtData('internal-sale-list')
    await refresh()
  } catch {
    if (currentEndpoint !== endpoint.value) return
    closeConversion()
    conversionError.value = 'Could not confirm conversion. Review the current reservation status and approved price before trying again.'
    await refresh()
  } finally {
    saving.value = false
  }
}

function closeExtension() {
  extension.value = null
  extensionError.value = ''
}

function startExtension() {
  if (!reservation.value || !canCancel.value || saving.value) return

  feedback.value = ''
  cancellationError.value = ''
  extension.value = { expectedExpiry: reservation.value.expiresAt, expiryDate: '', expiryTime: '', reason: '' }
}

async function saveExtension() {
  if (!extension.value || !canCancel.value || staleExtension.value || saving.value) return

  const input = { ...extension.value }
  const parsed = extendReservationSchema.safeParse(input)
  if (!parsed.success || parsed.data.expiresAt <= input.expectedExpiry) {
    extensionError.value = 'Enter a later expiry in Sri Lanka time and provide a reason.'
    return
  }

  const currentEndpoint = endpoint.value
  saving.value = true
  extensionError.value = ''
  try {
    await $fetch(`${currentEndpoint}/extend`, {
      method: 'POST',
      body: input,
      retry: 0,
    })
    if (currentEndpoint !== endpoint.value) return

    closeExtension()
    feedback.value = 'Reservation expiry extended.'
    await refresh()
  } catch {
    if (currentEndpoint !== endpoint.value) return

    extensionError.value = 'Could not confirm the extension. Review the current expiry before retrying.'
    await refresh()
  } finally {
    saving.value = false
  }
}

function closeCancellation() {
  confirming.value = false
  reason.value = ''
  cancellationError.value = ''
}

watch(endpoint, () => {
  closeCancellation()
  closeExtension()
  closeConversion()
  feedback.value = ''
})

async function cancelReservation() {
  const explanation = reason.value.trim()
  if (!confirming.value || !canCancel.value || saving.value || !explanation) return

  const currentEndpoint = endpoint.value
  saving.value = true
  cancellationError.value = ''
  try {
    await $fetch(`${currentEndpoint}/cancel`, {
      method: 'POST',
      body: { reason: explanation },
      retry: 0,
    })
    if (currentEndpoint !== endpoint.value) return

    closeCancellation()
    feedback.value = 'Reservation cancelled. The vehicle allocation was released.'
    await refresh()
  } catch {
    if (currentEndpoint !== endpoint.value) return
    cancellationError.value = 'Could not confirm cancellation. Review the current reservation status before retrying.'
    await refresh()
  } finally {
    saving.value = false
  }
}
const formatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: businessTimeZone,
})
</script>

<template>
  <main class="mx-auto max-w-2xl space-y-4 px-4 py-10">
    <NuxtLink to="/reservations" class="text-primary underline">Back to reservations</NuxtLink>
    <UCard>
      <template #header>
        <h1 class="text-xl font-semibold">Reservation details</h1>
      </template>
      <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading reservation…" />
      <p v-else-if="error" role="alert">
        {{ error.statusCode === 404 ? 'Reservation not found.' : 'Reservation details are unavailable. Check your session and permissions.' }}
      </p>
      <dl v-else-if="reservation" class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 break-words">
        <dt>Reference</dt>
        <dd>{{ reservation.reference }}</dd>
        <dt>Status</dt>
        <dd class="capitalize">{{ reservation.status }}</dd>
        <dt>Customer</dt>
        <dd>
          <NuxtLink :to="`/customers/${reservation.customerId}`" class="text-primary underline">
            {{ reservation.customerName }} · {{ reservation.customerReference }}
          </NuxtLink>
        </dd>
        <dt>Vehicle</dt>
        <dd>
          <NuxtLink :to="`/inventory/vehicles/${reservation.vehicleId}`" class="text-primary underline">
            {{ reservation.vehicleReference }}
          </NuxtLink>
        </dd>
        <dt>Created by</dt>
        <dd>{{ reservation.creatorName }}</dd>
        <dt>Created</dt>
        <dd>{{ formatter.format(reservation.createdAt) }}</dd>
        <dt>Expiry</dt>
        <dd>{{ formatter.format(reservation.expiresAt) }} (Sri Lanka time)</dd>
        <dt>Notes</dt>
        <dd class="whitespace-pre-wrap">{{ reservation.notes ?? 'No notes' }}</dd>
        <template v-if="reservation.saleId && reservation.saleReference">
          <dt>Converted sale</dt>
          <dd><NuxtLink :to="`/sales/${reservation.saleId}`" class="text-primary underline">{{ reservation.saleReference }}</NuxtLink></dd>
        </template>
      </dl>
    </UCard>
    <UButton v-if="canCancel && !confirming && !extension && !conversion" variant="outline" :disabled="saving" @click="startExtension">
      Extend reservation
    </UButton>
    <UButton v-if="canCancel && !confirming && !extension && !conversion" color="error" variant="outline" :disabled="saving" @click="confirming = true">
      Cancel reservation
    </UButton>
    <UButton v-if="canConvert && !confirming && !extension && !conversion" :disabled="saving" @click="startConversion">
      Convert to sale draft
    </UButton>
    <UCard v-if="conversion">
      <template #header><h2 class="text-lg font-semibold">Convert to sale draft</h2></template>
      <form class="space-y-4" @submit.prevent="saveConversion">
        <p>Latest approved selling price LKR {{ formatLkrForDisplay(conversion.priceMinor) }}</p>
        <fieldset class="space-y-4" :disabled="saving">
          <UFormField label="Down payment (LKR)" required>
            <UInput v-model="conversion.downPayment" inputmode="decimal" :maxlength="17" required />
          </UFormField>
          <UFormField label="Final settlement source" required>
            <USelect v-model="conversion.finalSettlementSource" :items="settlementOptions" placeholder="Select a source" />
          </UFormField>
        </fieldset>
        <div class="flex flex-wrap gap-2">
          <UButton type="submit" :loading="saving" :disabled="saving || !canConvert">Confirm conversion</UButton>
          <UButton type="button" variant="outline" :disabled="saving" @click="closeConversion">Close form</UButton>
        </div>
      </form>
    </UCard>
    <UCard v-if="canCancel && confirming">
      <template #header>
        <h2 class="text-lg font-semibold">Cancel reservation</h2>
      </template>
      <form class="space-y-4" @submit.prevent="cancelReservation">
        <p>Cancelling this reservation releases the vehicle for another booking.</p>
        <UFormField label="Cancellation reason" required>
          <UTextarea v-model="reason" class="w-full" :maxlength="500" :disabled="saving" required />
        </UFormField>
        <div class="flex flex-wrap gap-2">
          <UButton type="submit" color="error" :loading="saving" :disabled="saving || !reason.trim()">Confirm cancellation</UButton>
          <UButton type="button" variant="outline" :disabled="saving" @click="closeCancellation">Keep reservation</UButton>
        </div>
      </form>
    </UCard>
    <UCard v-if="extension">
      <template #header>
        <h2 class="text-lg font-semibold">Extend reservation</h2>
      </template>
      <form class="space-y-4" @submit.prevent="saveExtension">
        <fieldset class="space-y-4" :disabled="saving">
          <UFormField label="New expiry date" required>
            <UInput v-model="extension.expiryDate" type="date" required />
          </UFormField>
          <UFormField label="New expiry time" hint="Sri Lanka time" required>
            <UInput v-model="extension.expiryTime" type="time" required />
          </UFormField>
          <UFormField label="Reason for extending" required>
            <UTextarea v-model="extension.reason" class="w-full" :maxlength="500" required />
          </UFormField>
        </fieldset>
        <p v-if="staleExtension" role="status">The expiry changed. Review it and open a new extension before saving.</p>
        <p v-else-if="status === 'success' && !canCancel" role="status">This reservation is no longer eligible for extension.</p>
        <p v-if="extensionError" role="alert" class="text-error">{{ extensionError }}</p>
        <div class="flex flex-wrap gap-2">
          <UButton type="submit" :loading="saving" :disabled="saving || staleExtension || !canCancel || !extension.reason.trim()">
            Confirm extension
          </UButton>
          <UButton type="button" variant="outline" :disabled="saving" @click="closeExtension">Cancel</UButton>
        </div>
      </form>
    </UCard>
    <p v-if="feedback" role="status">{{ feedback }}</p>
    <p v-if="cancellationError" role="alert" class="text-error">{{ cancellationError }}</p>
    <p v-if="conversionError" role="alert" class="text-error">{{ conversionError }}</p>
  </main>
</template>

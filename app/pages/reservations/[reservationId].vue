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
  <main class="v1-page workspace-page reservation-page">
    <NuxtLink to="/reservations" class="workspace-back">← Back to reservations</NuxtLink>
    <p v-if="status === 'idle' || status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading reservation…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>{{ error.statusCode === 404 ? 'Reservation not found' : 'Reservation unavailable' }}</h2>
      <p role="alert">{{ error.statusCode === 404 ? 'Reservation not found.' : 'Reservation details are unavailable. Check your session and permissions.' }}</p>
    </div>
    <div v-else-if="reservation" class="reservation-single">
      <aside class="reservation-detail" aria-label="Reservation details">
        <div class="reservation-detail-heading">
          <div><p class="eyebrow">RESERVATION DETAIL</p><h1>{{ reservation.reference }}</h1></div>
          <span class="reservation-status" :class="`is-${reservation.status}`">{{ reservation.status }}</span>
        </div>
        <dl>
          <div><dt>Customer</dt><dd><NuxtLink :to="`/customers/${reservation.customerId}`">{{ reservation.customerName }}</NuxtLink><small>{{ reservation.customerReference }}</small></dd></div>
          <div><dt>Vehicle</dt><dd><NuxtLink :to="`/inventory/vehicles/${reservation.vehicleId}`">{{ reservation.vehicleReference }}</NuxtLink></dd></div>
          <div><dt>Created by</dt><dd>{{ reservation.creatorName }}</dd></div>
          <div><dt>Created</dt><dd>{{ formatter.format(reservation.createdAt) }}</dd></div>
          <div><dt>Expiry</dt><dd>{{ formatter.format(reservation.expiresAt) }}<small>Sri Lanka time</small></dd></div>
          <div v-if="reservation.saleId && reservation.saleReference"><dt>Converted sale</dt><dd><NuxtLink :to="`/sales/${reservation.saleId}`">{{ reservation.saleReference }}</NuxtLink></dd></div>
        </dl>
        <div><h4>Staff notes</h4><p class="whitespace-pre-wrap">{{ reservation.notes ?? 'No notes' }}</p></div>
        <div v-if="(canCancel || canConvert) && !confirming && !extension && !conversion" class="reservation-detail-actions">
          <button v-if="canConvert" type="button" class="primary-button" :disabled="saving" @click="startConversion">Convert to sale draft</button>
          <button v-if="canCancel" type="button" class="inventory-secondary" :disabled="saving" @click="startExtension">Extend reservation</button>
          <button v-if="canCancel" type="button" class="inventory-danger" :disabled="saving" @click="confirming = true">Cancel reservation</button>
        </div>
        <p v-if="feedback" class="reservation-feedback" role="status">{{ feedback }}</p>
        <p v-if="cancellationError" class="reservation-feedback is-error" role="alert">{{ cancellationError }}</p>
        <p v-if="conversionError" class="reservation-feedback is-error" role="alert">{{ conversionError }}</p>
      </aside>

      <form v-if="conversion" class="reservation-form" @submit.prevent="saveConversion">
        <div class="reservation-form-heading"><div><p class="eyebrow">SALE WORKFLOW</p><h2>Convert to sale draft</h2></div><button type="button" class="inventory-secondary" :disabled="saving" @click="closeConversion">Close form</button></div>
        <p class="reservation-hint">Latest approved selling price LKR {{ formatLkrForDisplay(conversion.priceMinor) }}</p>
        <fieldset class="reservation-form-grid" :disabled="saving">
          <label>Down payment (LKR) *<input v-model="conversion.downPayment" inputmode="decimal" maxlength="17" required></label>
          <label>Final settlement source *
            <select v-model="conversion.finalSettlementSource" required>
              <option :value="undefined" disabled>Select a source</option>
              <option v-for="option in settlementOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
            </select>
          </label>
        </fieldset>
        <button type="submit" class="primary-button" :disabled="saving || !canConvert">{{ saving ? 'Saving…' : 'Confirm conversion' }}</button>
      </form>

      <form v-if="canCancel && confirming" class="reservation-form" @submit.prevent="cancelReservation">
        <div class="reservation-form-heading"><div><p class="eyebrow">CONFIRM CANCELLATION</p><h2>Cancel {{ reservation.reference }}?</h2></div></div>
        <p class="reservation-hint">Cancelling this reservation releases the vehicle for another booking. The reservation stays in history.</p>
        <div class="reservation-form-grid">
          <label class="reservation-wide">Cancellation reason *<textarea v-model="reason" rows="3" maxlength="500" :disabled="saving" required /></label>
        </div>
        <div class="reservation-detail-actions">
          <button type="button" class="inventory-secondary" :disabled="saving" @click="closeCancellation">Keep reservation</button>
          <button type="submit" class="inventory-danger" :disabled="saving || !reason.trim()">{{ saving ? 'Cancelling…' : 'Confirm cancellation' }}</button>
        </div>
      </form>

      <form v-if="extension" class="reservation-form" @submit.prevent="saveExtension">
        <div class="reservation-form-heading"><div><p class="eyebrow">EXTEND HOLD</p><h2>Extend reservation</h2></div><button type="button" class="inventory-secondary" :disabled="saving" @click="closeExtension">Cancel</button></div>
        <fieldset class="reservation-form-grid" :disabled="saving">
          <label>New expiry date *<input v-model="extension.expiryDate" type="date" required></label>
          <label>New expiry time (Sri Lanka time) *<input v-model="extension.expiryTime" type="time" required></label>
          <label class="reservation-wide">Reason for extending *<textarea v-model="extension.reason" rows="3" maxlength="500" required /></label>
        </fieldset>
        <p v-if="staleExtension" class="reservation-feedback" role="status">The expiry changed. Review it and open a new extension before saving.</p>
        <p v-else-if="status === 'success' && !canCancel" class="reservation-feedback" role="status">This reservation is no longer eligible for extension.</p>
        <p v-if="extensionError" class="reservation-feedback is-error" role="alert">{{ extensionError }}</p>
        <button type="submit" class="primary-button" :disabled="saving || staleExtension || !canCancel || !extension.reason.trim()">{{ saving ? 'Saving…' : 'Confirm extension' }}</button>
      </form>
    </div>
  </main>
</template>

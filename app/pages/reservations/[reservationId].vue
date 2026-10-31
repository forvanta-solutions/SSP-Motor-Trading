<script setup lang="ts">
import { businessTimeZone } from '../../../shared/time/colombo'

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
const canCancel = computed(() => status.value === 'success'
  && (session.value?.role === 'ceo' || session.value?.role === 'manager')
  && reservation.value?.status === 'active'
  && reservation.value.expiresAt > Date.now())

function closeCancellation() {
  confirming.value = false
  reason.value = ''
  cancellationError.value = ''
}

watch(endpoint, () => {
  closeCancellation()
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
      <p v-if="status === 'idle' || status === 'pending'" role="status">Loading reservation…</p>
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
      </dl>
    </UCard>
    <UButton v-if="canCancel && !confirming" color="error" variant="outline" :disabled="saving" @click="confirming = true">
      Cancel reservation
    </UButton>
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
    <p v-if="feedback" role="status">{{ feedback }}</p>
    <p v-if="cancellationError" role="alert" class="text-error">{{ cancellationError }}</p>
  </main>
</template>

<script setup lang="ts">
import { businessTimeZone } from '../../../shared/time/colombo'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Reservation details', robots: 'noindex, nofollow' })

const route = useRoute()
const endpoint = computed(() => `/api/reservations/${encodeURIComponent(String(route.params.reservationId))}` as const)
const { data: reservation, status, error } = await useFetch(endpoint, {
  method: 'GET',
  server: false,
})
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
  </main>
</template>

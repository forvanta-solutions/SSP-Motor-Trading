<script setup lang="ts">
import { formatLkrMinorUnits } from '../../../shared/money/lkr'
import type { readPublicVehicle } from '../../../server/services/public/catalogue-detail'

type PublicVehicle = NonNullable<Awaited<ReturnType<typeof readPublicVehicle>>>

definePageMeta({ layout: 'public' })
const route = useRoute()
const reference = String(route.params.reference)
const { data: vehicle, status, error } = await useFetch<PublicVehicle>(`/api/public/vehicles/${reference}`)
if (error.value?.statusCode === 404) throw createError({ statusCode: 404, statusMessage: 'Vehicle not found' })
useSeoMeta({
  title: () => vehicle.value ? `${vehicle.value.title} | SSP Motor Trading` : 'Vehicle | SSP Motor Trading',
  description: () => vehicle.value?.description || 'View an SSP Motor Trading vehicle.',
})
const availabilityLabels = {
  available: 'Available',
  coming_soon: 'Coming soon',
  reserved: 'Reserved',
  unavailable: 'Unavailable',
  sold: 'Sold',
} as const
</script>

<template>
  <UContainer class="space-y-8 py-12 sm:py-16">
    <NuxtLink to="/vehicles" class="text-sm font-medium underline">← All vehicles</NuxtLink>
    <p v-if="status === 'pending'" role="status">Loading vehicle…</p>
    <p v-else-if="status === 'error'" role="alert">Vehicle details are unavailable. Please try again.</p>
    <div v-else-if="vehicle" class="space-y-10">
      <div class="space-y-4">
        <p class="text-sm text-[#52615a]">{{ vehicle.reference }}</p>
        <h1 class="text-4xl font-semibold tracking-tight">{{ vehicle.title }}</h1>
        <div class="flex flex-wrap items-center gap-4">
          <p class="text-xl font-semibold">LKR {{ formatLkrMinorUnits(vehicle.priceMinor) }}</p>
          <NuxtLink
            :to="{ path: '/finance', query: { price: formatLkrMinorUnits(vehicle.priceMinor) } }"
            class="text-sm font-semibold underline underline-offset-4">
            Estimate finance payments
          </NuxtLink>
          <UBadge color="neutral" variant="subtle">{{ availabilityLabels[vehicle.availability] }}</UBadge>
          <span v-if="vehicle.negotiable" class="text-sm">Negotiable, subject to approval</span>
          <NuxtLink :to="`/enquire?vehicle=${vehicle.reference}`" class="text-sm font-semibold underline">Enquire about this vehicle</NuxtLink>
          <NuxtLink :to="`/appointments/request?vehicle=${vehicle.reference}`" class="text-sm font-semibold underline">Request a test drive</NuxtLink>
        </div>
      </div>
      <div v-if="vehicle.photoIds.length" class="grid gap-4 sm:grid-cols-2">
        <img
          v-for="photoId in vehicle.photoIds" :key="photoId"
          :src="`/api/public/vehicles/${vehicle.reference}/photos/${photoId}`"
          :alt="`${vehicle.make} ${vehicle.model}`" class="aspect-[4/3] w-full rounded-xl object-cover" loading="lazy">
      </div>
      <div class="grid gap-8 lg:grid-cols-2">
        <section class="space-y-4">
          <h2 class="text-2xl font-semibold">Overview</h2>
          <p v-if="vehicle.description" class="whitespace-pre-wrap leading-relaxed">{{ vehicle.description }}</p>
          <ul v-if="vehicle.features.length" class="list-inside list-disc space-y-1">
            <li v-for="feature in vehicle.features" :key="feature">{{ feature }}</li>
          </ul>
        </section>
        <section>
          <h2 class="mb-4 text-2xl font-semibold">Specifications</h2>
          <dl class="grid grid-cols-2 gap-4 text-sm">
            <template
              v-for="[label, value] in Object.entries({
                Make: vehicle.make, Model: vehicle.model, Grade: vehicle.grade,
                Year: vehicle.manufactureYear, Category: vehicle.category,
                Body: vehicle.bodyType, Color: vehicle.exteriorColor,
                Fuel: vehicle.fuelType, Transmission: vehicle.transmission,
                'Mileage (km)': vehicle.mileageKm, Seats: vehicle.seatCount,
              })" :key="label">
              <div v-if="value !== null" class="border-b border-[#d9dbd5] pb-2">
                <dt class="text-[#52615a]">{{ label }}</dt><dd class="font-medium">{{ value }}</dd>
              </div>
            </template>
          </dl>
        </section>
      </div>
    </div>
  </UContainer>
</template>

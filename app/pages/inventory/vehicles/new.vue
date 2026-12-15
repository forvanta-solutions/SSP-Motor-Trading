<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Register vehicle', robots: 'noindex, nofollow' })
</script>

<template>
  <main class="mx-auto max-w-lg px-4 py-10">
    <UCard>
      <template #header><h1 class="text-xl font-semibold">Register vehicle</h1></template>
      <VehicleRegistrationForm />
    </UCard>
  </main>
</template>

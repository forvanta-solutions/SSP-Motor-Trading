<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Register vehicle', robots: 'noindex, nofollow' })
</script>

<template>
  <main class="v1-page workspace-page">
    <NuxtLink to="/inventory/vehicles" class="workspace-back">← Back to inventory</NuxtLink>
    <section class="reservation-form vehicle-register-form">
      <div class="reservation-form-heading"><div><p class="eyebrow">NEW VEHICLE</p><h1>Add vehicle</h1></div></div>
      <VehicleRegistrationForm />
    </section>
  </main>
</template>

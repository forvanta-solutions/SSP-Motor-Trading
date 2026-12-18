<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Handover preparation', robots: 'noindex, nofollow' })
const saleId = String(useRoute().params.saleId)
</script>

<template>
  <main class="v1-page workspace-page">
    <NuxtLink to="/handovers" class="workspace-back">← Back to handovers</NuxtLink>
    <header class="workspace-hero">
      <p class="eyebrow">VEHICLE DELIVERY OPERATIONS</p>
      <h1>Handover preparation</h1>
      <p class="workspace-description">Complete the delivery checklist and documents before the vehicle leaves the branch.</p>
    </header>
    <SaleHandoverPreparation :sale-id="saleId" />
  </main>
</template>

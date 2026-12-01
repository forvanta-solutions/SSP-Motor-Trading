<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Handover preparation', robots: 'noindex, nofollow' })
const saleId = String(useRoute().params.saleId)
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-5 px-4 py-10">
    <UButton to="/handovers" variant="link">Back to handovers</UButton>
    <h1 class="text-2xl font-semibold">Handover preparation</h1>
    <SaleHandoverPreparation :sale-id="saleId" />
  </main>
</template>

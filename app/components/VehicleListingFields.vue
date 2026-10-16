<script setup lang="ts">
import type { listingDraft } from '../utils/vehicle-listing-fields'

const listing = defineModel<ReturnType<typeof listingDraft>>({ required: true })
</script>

<template>
  <fieldset class="space-y-4">
    <legend class="mb-3 font-semibold">Listing content</legend>
    <UFormField label="Listing title">
      <UInput v-model="listing.listingTitle" class="w-full" :maxlength="100" />
    </UFormField>
    <UFormField label="Listing description">
      <UTextarea v-model="listing.listingDescription" class="w-full" :maxlength="2000" />
    </UFormField>
    <UFormField label="Listing features" hint="One per line, up to 10 features of 100 characters each">
      <UTextarea v-model="listing.listingFeatures" class="w-full" />
    </UFormField>
    <UCheckbox v-model="listing.negotiable" label="Negotiable" />
    <UFormField label="Internal video URL" hint="HTTPS links only">
      <UInput v-model="listing.internalVideoUrl" class="w-full" type="url" :maxlength="500" />
    </UFormField>
  </fieldset>
</template>

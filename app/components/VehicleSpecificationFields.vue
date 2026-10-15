<script setup lang="ts">
import type { specificationDraft } from '../utils/vehicle-specification-fields'
import { vehicleNumericSpecifications, vehicleTextSpecifications } from '../utils/vehicle-specification-fields'

const fields = defineModel<ReturnType<typeof specificationDraft>>({ required: true })
</script>

<template>
  <fieldset class="grid gap-4 sm:grid-cols-2">
    <legend class="mb-3 font-semibold">Vehicle specifications</legend>
    <UFormField v-for="field in vehicleTextSpecifications" :key="field.key" :label="field.label">
      <UInput v-model="fields[field.key]" class="w-full" :maxlength="100" />
    </UFormField>
    <UFormField
      v-for="field in vehicleNumericSpecifications"
      :key="field.key"
      :label="field.label"
      :hint="field.key === 'electricRangeKm' || field.key === 'batteryCapacityKwh' ? 'If applicable' : undefined"
    >
      <UInput
        v-model="fields[field.key]"
        class="w-full"
        :inputmode="'decimal' in field ? 'decimal' : 'numeric'"
        :pattern="'decimal' in field ? '[0-9]+([.][0-9]+)?' : '[0-9]+'"
      />
    </UFormField>
  </fieldset>
</template>

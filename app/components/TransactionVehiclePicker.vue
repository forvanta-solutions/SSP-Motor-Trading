<script setup lang="ts">
const props = defineProps<{ purpose: 'quotation' | 'sale' }>()
type VehicleOption = { id: string, reference: string, make: string, model: string, grade: string | null, approvedPriceMinor: number | null }
const selected = defineModel<VehicleOption | null>({ required: true })
const term = ref('')
const query = ref('')
const page = ref(1)
const searching = ref(false)
const errorMessage = ref('')
const results = ref<{ vehicles: VehicleOption[], hasNextPage: boolean } | null>(null)

async function search(value: string, nextPage: number) {
  if (searching.value || value.trim().length < 2) return

  searching.value = true
  errorMessage.value = ''
  results.value = null
  try {
    results.value = await $fetch('/api/inventory/vehicles', {
      query: { search: value.trim(), page: nextPage, purpose: props.purpose },
    })
    query.value = value.trim()
    page.value = nextPage
  } catch {
    errorMessage.value = 'Could not load vehicles. Check your session and try again.'
  } finally {
    searching.value = false
  }
}
</script>

<template>
  <div class="space-y-3">
    <div v-if="selected" class="flex flex-wrap items-center gap-2">
      <p>{{ selected.reference }} · {{ selected.make }} {{ selected.model }} {{ selected.grade }}</p>
      <UButton type="button" variant="ghost" @click="selected = null">Change vehicle</UButton>
    </div>
    <template v-else>
      <form class="flex flex-wrap items-end gap-2" @submit.prevent="search(term, 1)">
        <UFormField label="Vehicle reference, make, or model">
          <UInput v-model="term" type="search" :maxlength="100" :disabled="searching" autocomplete="off" />
        </UFormField>
        <UButton type="submit" :loading="searching" :disabled="searching || term.trim().length < 2">Search</UButton>
      </form>
      <p v-if="results && !results.vehicles.length" role="status">No vehicles match.</p>
      <ul v-if="results?.vehicles.length" class="divide-y divide-default">
        <li v-for="vehicle in results.vehicles" :key="vehicle.id" class="flex flex-wrap items-center justify-between gap-2 py-2">
          <span>{{ vehicle.reference }} · {{ vehicle.make }} {{ vehicle.model }} {{ vehicle.grade }}</span>
          <UButton type="button" variant="outline" @click="selected = vehicle">Select vehicle</UButton>
        </li>
      </ul>
      <nav v-if="results && (page > 1 || results.hasNextPage)" aria-label="Vehicle result pages" class="flex gap-2">
        <UButton type="button" variant="outline" :disabled="page === 1" @click="search(query, page - 1)">Previous</UButton>
        <UButton type="button" variant="outline" :disabled="!results.hasNextPage || page >= 100_000" @click="search(query, page + 1)">Next</UButton>
      </nav>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
    </template>
  </div>
</template>

<script setup lang="ts">
type CustomerOption = { id: string, name: string, reference: string }
const selected = defineModel<CustomerOption | null>({ required: true })
const term = ref('')
const submittedTerm = ref('')
const page = ref(1)
const results = ref<{ customers: CustomerOption[], hasNextPage: boolean } | null>(null)
const searching = ref(false)
const errorMessage = ref('')

async function search(value: string, nextPage: number) {
  if (searching.value || value.length < 2) return

  searching.value = true
  errorMessage.value = ''
  results.value = null
  try {
    results.value = await $fetch('/api/customers/lookup', {
      method: 'POST',
      body: { term: value, page: nextPage, activeOnly: true },
    })
    submittedTerm.value = value
    page.value = nextPage
  } catch {
    errorMessage.value = 'Could not load customers. Check your session and try again.'
  } finally {
    searching.value = false
  }
}
</script>

<template>
  <div class="space-y-3">
    <div v-if="selected" class="flex flex-wrap items-center gap-2">
      <p>{{ selected.name }} · {{ selected.reference }}</p>
      <UButton type="button" variant="ghost" @click="selected = null">Change customer</UButton>
    </div>
    <template v-else>
      <form class="flex flex-wrap items-end gap-2" @submit.prevent="search(term.trim(), 1)">
        <UFormField label="Customer reference, name, or full phone number">
          <UInput v-model="term" type="search" :maxlength="150" :disabled="searching" autocomplete="off" />
        </UFormField>
        <UButton type="submit" :loading="searching" :disabled="searching || term.trim().length < 2">Search</UButton>
      </form>
      <p v-if="results && !results.customers.length" role="status">No active customers match.</p>
      <ul v-if="results?.customers.length" class="divide-y divide-default">
        <li v-for="customer in results.customers" :key="customer.id" class="flex flex-wrap items-center justify-between gap-2 py-2">
          <span>{{ customer.name }} · {{ customer.reference }}</span>
          <UButton type="button" variant="outline" @click="selected = customer">Select customer</UButton>
        </li>
      </ul>
      <nav v-if="results && (page > 1 || results.hasNextPage)" aria-label="Customer result pages" class="flex gap-2">
        <UButton type="button" variant="outline" :disabled="page === 1" @click="search(submittedTerm, page - 1)">Previous</UButton>
        <UButton type="button" variant="outline" :disabled="!results.hasNextPage || page >= 100_000" @click="search(submittedTerm, page + 1)">Next</UButton>
      </nav>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
    </template>
  </div>
</template>

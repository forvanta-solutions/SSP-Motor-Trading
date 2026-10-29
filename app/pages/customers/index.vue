<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Find customer', robots: 'noindex, nofollow' })

const term = ref('')
const submittedTerm = ref('')
const page = ref(1)
const results = ref<{ customers: { id: string, reference: string, name: string, archived: boolean }[], hasNextPage: boolean } | null>(null)
const searching = ref(false)
const errorMessage = ref('')

async function search(value: string, nextPage: number) {
  if (searching.value || value.length < 2) return

  results.value = null
  errorMessage.value = ''
  searching.value = true
  try {
    results.value = await $fetch('/api/customers/lookup', {
      method: 'POST',
      body: { term: value, page: nextPage },
    })
    submittedTerm.value = value
    page.value = nextPage
  } catch {
    errorMessage.value = 'Customer lookup failed. Check your session and try again.'
  } finally {
    searching.value = false
  }
}
</script>

<template>
  <main class="mx-auto max-w-xl space-y-5 px-4 py-10">
    <h1 class="text-xl font-semibold">Find customer</h1>
    <form class="flex flex-wrap items-end gap-3" @submit.prevent="search(term.trim(), 1)">
      <UFormField label="Customer reference, name, or full phone number">
        <UInput v-model="term" type="search" autocomplete="off" :maxlength="150" />
      </UFormField>
      <UButton type="submit" :loading="searching" :disabled="searching || term.trim().length < 2">Search</UButton>
    </form>
    <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
    <template v-if="results">
      <p v-if="!results.customers.length" role="status">No matching customers.</p>
      <ul v-else class="divide-y divide-default">
        <li v-for="customer in results.customers" :key="customer.id" class="break-words py-3">
          <NuxtLink :to="`/customers/${customer.id}`" class="font-medium text-primary underline">{{ customer.name }}</NuxtLink>
          <span class="ml-2 text-sm">{{ customer.reference }}</span>
          <UBadge v-if="customer.archived" class="ml-2" color="neutral" variant="subtle">Archived</UBadge>
        </li>
      </ul>
      <nav v-if="page > 1 || results.hasNextPage" class="flex gap-2" aria-label="Customer result pages">
        <UButton variant="outline" :disabled="page === 1" @click="search(submittedTerm, page - 1)">Previous</UButton>
        <UButton variant="outline" :disabled="!results.hasNextPage || page >= 100_000" @click="search(submittedTerm, page + 1)">Next</UButton>
      </nav>
    </template>
  </main>
</template>

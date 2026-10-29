<script setup lang="ts">
const props = defineProps<{ enquiryId: string }>()
const emit = defineEmits<{ linked: [] }>()
type CustomerOption = { id: string, name: string, reference: string }
const term = ref('')
const submittedTerm = ref('')
const page = ref(1)
const results = ref<{ customers: CustomerOption[], hasNextPage: boolean } | null>(null)
const selected = ref<CustomerOption | null>(null)
const busy = ref(false)
const errorMessage = ref('')

async function search(value: string, nextPage: number) {
  if (busy.value || value.length < 2) return

  busy.value = true
  selected.value = null
  results.value = null
  errorMessage.value = ''
  try {
    results.value = await $fetch('/api/customers/lookup', {
      method: 'POST',
      body: { term: value, page: nextPage, activeOnly: true },
    })
    submittedTerm.value = value
    page.value = nextPage
  } catch {
    errorMessage.value = 'Could not find customers. Check your session and try again.'
  } finally {
    busy.value = false
  }
}

async function linkCustomer() {
  if (!selected.value || busy.value) return

  busy.value = true
  errorMessage.value = ''
  try {
    await $fetch(`/api/enquiries/${encodeURIComponent(props.enquiryId)}/customer-link`, {
      method: 'POST',
      body: { customerId: selected.value.id },
      retry: 0,
    })
    emit('linked')
  } catch {
    selected.value = null
    errorMessage.value = 'Could not confirm the link. Reload the enquiry before trying again.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Link existing customer</h2>
    </template>
    <div class="space-y-4">
      <form class="flex flex-wrap items-end gap-3" @submit.prevent="search(term.trim(), 1)">
        <UFormField label="Customer reference, name, or full phone number">
          <UInput v-model="term" type="search" autocomplete="off" :maxlength="150" :disabled="busy" />
        </UFormField>
        <UButton type="submit" :disabled="busy || term.trim().length < 2">Search</UButton>
      </form>
      <p v-if="results && !results.customers.length" role="status">No matching customers.</p>
      <ul v-if="results?.customers.length" class="divide-y divide-default">
        <li v-for="customer in results.customers" :key="customer.id" class="flex flex-wrap items-center justify-between gap-2 py-2">
          <span class="break-words">{{ customer.name }} · {{ customer.reference }}</span>
          <UButton variant="outline" :disabled="busy" @click="selected = customer">Select</UButton>
        </li>
      </ul>
      <nav v-if="results && (page > 1 || results.hasNextPage)" aria-label="Customer result pages" class="flex gap-2">
        <UButton variant="outline" :disabled="busy || page === 1" @click="search(submittedTerm, page - 1)">Previous</UButton>
        <UButton variant="outline" :disabled="busy || !results.hasNextPage || page >= 100_000" @click="search(submittedTerm, page + 1)">Next</UButton>
      </nav>
      <div v-if="selected" class="space-y-2">
        <p>Link {{ selected.name }} ({{ selected.reference }}) to this enquiry?</p>
        <div class="flex gap-2">
          <UButton :loading="busy" :disabled="busy" @click="linkCustomer">Confirm link</UButton>
          <UButton variant="outline" :disabled="busy" @click="selected = null">Cancel</UButton>
        </div>
      </div>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
    </div>
  </UCard>
</template>

<script setup lang="ts">
import { createReservationSchema } from '../../shared/validation/reservation'

const props = defineProps<{ vehicleId: string }>()
const emit = defineEmits<{ reserved: [] }>()
type CustomerOption = { id: string, name: string, reference: string }
const term = ref('')
const submittedTerm = ref('')
const page = ref(1)
const results = ref<{ customers: CustomerOption[], hasNextPage: boolean } | null>(null)
const customer = ref<CustomerOption | null>(null)
const draft = reactive({ expiryDate: '', expiryTime: '', notes: '' })
const searching = ref(false)
const saving = ref(false)
const reference = ref('')
const errorMessage = ref('')

async function search(value: string, nextPage: number) {
  if (searching.value || value.length < 2) return

  searching.value = true
  errorMessage.value = ''
  try {
    results.value = await $fetch('/api/customers/lookup', {
      method: 'POST',
      body: { term: value, page: nextPage, activeOnly: true },
    })
    submittedTerm.value = value
    page.value = nextPage
  } catch {
    errorMessage.value = 'Could not load customer results. Try again.'
  } finally {
    searching.value = false
  }
}

async function reserve() {
  if (!customer.value || saving.value || reference.value) return

  const input = { ...draft, customerId: customer.value.id, vehicleId: props.vehicleId }
  const parsed = createReservationSchema.safeParse(input)
  if (!parsed.success || parsed.data.expiresAt <= Date.now()) {
    errorMessage.value = 'Enter a valid future expiry date and time in Sri Lanka time.'
    return
  }

  saving.value = true
  errorMessage.value = ''
  try {
    const result = await $fetch<{ reference: string }>('/api/reservations', {
      method: 'POST',
      body: input,
      retry: 0,
    })
    reference.value = result.reference
    emit('reserved')
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    errorMessage.value = code === 409
      ? 'The vehicle, customer, or session is no longer eligible for this reservation.'
      : 'Could not confirm the reservation. Check with your team before retrying.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Reserve vehicle</h2>
    </template>
    <p v-if="reference" role="status">Reservation created as <strong>{{ reference }}</strong>.</p>
    <div v-else class="space-y-4">
      <template v-if="!customer">
        <form class="flex flex-wrap items-end gap-2" @submit.prevent="search(term.trim(), 1)">
          <UFormField label="Customer reference, name, or full phone number">
            <UInput v-model="term" type="search" autocomplete="off" :maxlength="150" />
          </UFormField>
          <UButton type="submit" :loading="searching" :disabled="searching || term.trim().length < 2">Search</UButton>
        </form>
        <p v-if="results && !results.customers.length" role="status">No active customers match.</p>
        <ul v-if="results?.customers.length" class="divide-y divide-default">
          <li v-for="option in results.customers" :key="option.id" class="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>{{ option.name }} · {{ option.reference }}</span>
            <UButton variant="outline" :disabled="searching" @click="customer = option">Select customer</UButton>
          </li>
        </ul>
        <nav v-if="results && (page > 1 || results.hasNextPage)" aria-label="Customer result pages" class="flex gap-2">
          <UButton variant="outline" :disabled="searching || page === 1" @click="search(submittedTerm, page - 1)">Previous</UButton>
          <UButton variant="outline" :disabled="searching || !results.hasNextPage || page >= 100_000" @click="search(submittedTerm, page + 1)">Next</UButton>
        </nav>
      </template>
      <form v-else class="space-y-4" @submit.prevent="reserve">
        <p>{{ customer.name }} · {{ customer.reference }}</p>
        <UButton type="button" variant="ghost" :disabled="saving" @click="customer = null">Change customer</UButton>
        <fieldset class="space-y-4" :disabled="saving">
          <UFormField label="Expiry date" required>
            <UInput v-model="draft.expiryDate" type="date" required />
          </UFormField>
          <UFormField label="Expiry time" hint="Sri Lanka time" required>
            <UInput v-model="draft.expiryTime" type="time" required />
          </UFormField>
          <UFormField label="Notes">
            <UTextarea v-model="draft.notes" class="w-full" :maxlength="500" />
          </UFormField>
          <UButton type="submit" :loading="saving" :disabled="saving">Confirm reservation</UButton>
        </fieldset>
      </form>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
    </div>
  </UCard>
</template>

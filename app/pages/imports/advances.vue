<script setup lang="ts">
import { formatLkrMinorUnits } from '../../../shared/money/lkr'
import { businessTimeZone } from '../../../shared/time/colombo'
import { importAdvanceLookupSchema } from '../../../shared/validation/import-advance-payment'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Import advances', robots: 'noindex, nofollow' })

const { data: session, status: sessionStatus } = await useFetch('/api/auth/session', {
  key: 'account-layout-session',
  server: false,
})
const canView = computed(() => session.value?.role === 'ceo' || session.value?.role === 'manager')
const referenceInput = ref('')
const reference = ref('')
const page = ref(1)
const validationError = ref('')
const { data, status, error, execute } = await useFetch('/api/imports/advances', {
  key: 'internal-import-advances',
  query: { reference, page },
  server: false,
  immediate: false,
  watch: false,
})

async function findImport() {
  const input = importAdvanceLookupSchema.safeParse({ reference: referenceInput.value })
  if (!input.success) {
    validationError.value = 'Enter a full import reference such as IMP-2026-000001.'
    return
  }
  validationError.value = ''
  reference.value = input.data.reference
  page.value = 1
  await execute()
}

async function changePage(next: number) {
  page.value = next
  await execute()
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: businessTimeZone })
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-5 px-4 py-10">
    <h1 class="text-2xl font-semibold">Import advances</h1>
    <p v-if="sessionStatus === 'idle' || sessionStatus === 'pending'" role="status">Checking access…</p>
    <p v-else-if="!canView" role="alert">Sign in as CEO or Manager to view import advances.</p>
    <template v-else>
      <form class="flex flex-wrap items-end gap-2" @submit.prevent="findImport">
        <UFormField label="Import reference" :error="validationError || undefined" required>
          <UInput v-model="referenceInput" type="search" :maxlength="24" :disabled="status === 'pending'" required />
        </UFormField>
        <UButton type="submit" :loading="status === 'pending'" :disabled="status === 'pending'">Find import</UButton>
      </form>
      <p v-if="status === 'pending'" role="status">Loading advance payments…</p>
      <p v-else-if="reference && error" role="alert" class="text-error">
        {{ error.statusCode === 404 ? 'No confirmed or purchased customer import matches that reference.' : 'Could not load advances. Check your session and try again.' }}
      </p>
      <template v-else-if="reference && data">
        <UCard>
          <template #header>
            <h2 class="font-semibold">{{ data.import.reference }}</h2>
          </template>
          <dl class="grid gap-3 sm:grid-cols-2">
            <div><dt>Agreed advance</dt><dd>LKR {{ formatLkrMinorUnits(data.import.requiredMinor) }}</dd></div>
            <div><dt>Verified</dt><dd>LKR {{ formatLkrMinorUnits(data.import.verifiedMinor) }}</dd></div>
            <div><dt>Pending</dt><dd>LKR {{ formatLkrMinorUnits(data.import.pendingMinor) }}</dd></div>
            <div><dt>Remaining to verify</dt><dd>LKR {{ formatLkrMinorUnits(data.import.remainingMinor) }}</dd></div>
          </dl>
        </UCard>
        <p v-if="!data.payments.length" role="status">No advance payments on this page.</p>
        <ul v-else class="divide-y divide-default" aria-label="Advance payments">
          <li v-for="payment in data.payments" :key="payment.id" class="flex flex-wrap items-start justify-between gap-3 py-3">
            <div>
              <p class="font-medium">{{ payment.reference }} · <span class="capitalize">{{ payment.status }}</span></p>
              <p v-if="payment.receiptReference" class="text-sm">Receipt {{ payment.receiptReference }}</p>
            </div>
            <div class="text-sm">
              <p>LKR {{ formatLkrMinorUnits(payment.amountMinor) }}</p>
              <p>{{ dateFormatter.format(payment.paidAt) }} (Sri Lanka date)</p>
            </div>
          </li>
        </ul>
        <nav v-if="page > 1 || data.hasNextPage" class="flex items-center gap-3" aria-label="Advance payment pages">
          <UButton variant="outline" :disabled="page === 1" @click="changePage(page - 1)">Previous</UButton>
          <span>Page {{ page }}</span>
          <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000" @click="changePage(page + 1)">Next</UButton>
        </nav>
      </template>
    </template>
  </main>
</template>

<script setup lang="ts">
import { formatLkrForDisplay } from '../../../shared/money/lkr'
import { linkedImportSaleLookupSchema } from '../../../shared/validation/sale'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'New import-linked sale', robots: 'noindex, nofollow' })

const { data: session, status: sessionStatus } = await useFetch('/api/auth/session', {
  key: 'account-layout-session',
  server: false,
})
const canCreate = computed(() => session.value?.role === 'ceo' || session.value?.role === 'manager')
const page = ref(1)
const searchInput = ref('')
const search = ref('')
const { data: candidates, status: candidatesStatus, error: candidatesError } = await useFetch('/api/sales/imports/candidates', {
  key: 'sale-import-candidates', query: { page, search }, server: false,
})
const referenceInput = ref('')
const reference = ref('')
const saving = ref(false)
const validationError = ref('')
const saveError = ref('')
const notice = ref('')
const { data: order, status, error, execute } = await useFetch('/api/sales/imports/lookup', {
  query: { reference },
  server: false,
  immediate: false,
  watch: false,
})
const settlementLabels = { customer: 'Customer', finance_company: 'Finance company', both: 'Customer and finance company' }

function applySearch() {
  page.value = 1
  search.value = searchInput.value.trim()
}

async function selectImport(importReference: string) {
  referenceInput.value = importReference
  await findImport()
}

async function findImport() {
  if (!canCreate.value || saving.value || status.value === 'pending') return
  const input = linkedImportSaleLookupSchema.safeParse({ reference: referenceInput.value })
  if (!input.success) {
    validationError.value = 'Enter a full import reference such as IMP-2026-000001.'
    return
  }
  validationError.value = ''
  saveError.value = ''
  notice.value = ''
  reference.value = input.data.reference
  await execute()
}

async function createDraft() {
  const current = order.value
  if (!canCreate.value || !current?.canCreate || current.saleId || saving.value) return
  if (!window.confirm(`Create a sale draft for ${current.reference} and transfer its vehicle allocation?`)) return

  saving.value = true
  saveError.value = ''
  try {
    const draft = await $fetch(`/api/imports/${current.id}/sale-draft`, {
      method: 'POST', body: { version: current.version }, retry: 0,
    })
    clearNuxtData('internal-sale-list')
    notice.value = `Linked sale draft ${draft.reference} created.`
    await execute()
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    saveError.value = code === 401 || code === 403
      ? 'Sign in as CEO or Manager to create the sale draft.'
      : 'Could not confirm creation. Check the refreshed import and its linked draft before trying again.'
    await execute()
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="mx-auto max-w-3xl space-y-5 px-4 py-10">
    <UButton to="/sales" color="neutral" variant="ghost">Back to sales</UButton>
    <h1 class="text-2xl font-semibold">New import-linked sale</h1>
    <p v-if="sessionStatus === 'idle' || sessionStatus === 'pending'" role="status">Checking access…</p>
    <p v-else-if="!canCreate" role="alert">Sign in as CEO or Manager to create an import-linked sale.</p>
    <template v-else>
      <form class="flex flex-wrap items-end gap-2" @submit.prevent="applySearch">
        <UFormField label="Search customer name, customer reference, or import reference">
          <UInput v-model="searchInput" type="search" :maxlength="150" :disabled="saving" />
        </UFormField>
        <UButton type="submit" :disabled="saving || candidatesStatus === 'pending'">Search</UButton>
        <UButton v-if="search" type="button" variant="ghost" @click="searchInput = ''; applySearch()">Clear</UButton>
      </form>
      <SspWheelLoader v-if="candidatesStatus === 'pending' || candidatesStatus === 'idle'" inline label="Loading customer imports…" />
      <p v-else-if="candidatesError" role="alert">Customer imports could not be loaded. Check your session and permissions.</p>
      <template v-else-if="candidates">
        <p v-if="!candidates.imports.length" role="status">No customer imports match this page or search.</p>
        <ul v-else class="divide-y divide-default" aria-label="Customer imports">
          <li v-for="item in candidates.imports" :key="item.reference" class="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <p class="font-medium">{{ item.customerName }} · {{ item.customerReference }}</p>
              <p class="text-sm">{{ item.reference }} · {{ item.cancelled ? 'Cancelled' : item.status }}</p>
            </div>
            <UButton
              v-if="item.canSelect"
              variant="outline"
              :disabled="saving || status === 'pending'"
              :aria-label="`Select ${item.reference} for ${item.customerName}`"
              @click="selectImport(item.reference)"
            >Select import</UButton>
            <span v-else class="text-sm text-muted">Not ready for sale</span>
          </li>
        </ul>
        <nav v-if="page > 1 || candidates.hasNextPage" class="flex items-center gap-2" aria-label="Customer import pages">
          <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
          <span>Page {{ page }}</span>
          <UButton variant="outline" :disabled="!candidates.hasNextPage || page >= 100_000" @click="page++">Next</UButton>
        </nav>
      </template>
      <p v-if="validationError" role="alert" class="text-error">{{ validationError }}</p>
      <p v-if="notice" role="status">{{ notice }}</p>
      <p v-if="saveError" role="alert" class="text-error">{{ saveError }}</p>
      <SspWheelLoader v-if="status === 'pending'" inline label="Loading customer import…" />
      <p v-else-if="error" role="alert" class="text-error">
        {{ error.statusCode === 404 ? 'No purchased customer import with an approved final price matches that reference.' : 'Could not load the import. Check your session and try again.' }}
      </p>
      <UCard v-else-if="reference && order">
        <template #header>
          <h2 class="font-semibold">{{ order.reference }}</h2>
          <p class="text-sm">{{ order.customerName }} · {{ order.customerReference }} · {{ order.vehicleReference }}</p>
        </template>
        <dl class="grid gap-3 sm:grid-cols-2">
          <div><dt>Approved final price</dt><dd>LKR {{ formatLkrForDisplay(order.finalPriceMinor) }}</dd></div>
          <div><dt>Agreed advance</dt><dd>LKR {{ formatLkrForDisplay(order.advanceMinor) }}</dd></div>
          <div><dt>Agreed down payment</dt><dd>LKR {{ formatLkrForDisplay(order.downPaymentMinor) }}</dd></div>
          <div><dt>Planned final balance</dt><dd>LKR {{ formatLkrForDisplay(order.plannedFinalMinor) }} · {{ settlementLabels[order.finalSettlementSource] }}</dd></div>
        </dl>
        <template #footer>
          <UButton v-if="order.saleId" :to="`/sales/${order.saleId}`" variant="outline">
            View linked draft {{ order.saleReference }}
          </UButton>
          <UButton v-else-if="order.canCreate" :loading="saving" :disabled="saving" @click="createDraft">Create linked sale draft</UButton>
          <p v-else class="text-sm text-muted">This import is currently ineligible for a linked sale.</p>
        </template>
      </UCard>
    </template>
  </main>
</template>

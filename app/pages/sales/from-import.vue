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
  <main class="v1-page workspace-page reservation-single">
    <NuxtLink to="/sales" class="workspace-back">← Back to sales</NuxtLink>
    <section class="reservation-form import-form" aria-labelledby="sale-import-heading">
      <div class="reservation-form-heading">
        <p class="eyebrow">IMPORT-LINKED SALE</p>
        <h1 id="sale-import-heading">New import-linked sale</h1>
      </div>
      <p v-if="sessionStatus === 'idle' || sessionStatus === 'pending'" class="public-state" role="status">Checking access…</p>
      <p v-else-if="!canCreate" class="reservation-feedback is-error" role="alert">Sign in as CEO or Manager to create an import-linked sale.</p>
      <template v-else>
        <form class="import-form" @submit.prevent="applySearch">
          <label>Search customer name, customer reference, or import reference
            <span class="inventory-search-row">
              <input v-model="searchInput" type="search" maxlength="150" :disabled="saving">
              <button type="submit" class="inventory-secondary" :disabled="saving || candidatesStatus === 'pending'">Search</button>
              <button v-if="search" type="button" class="inventory-text-button" @click="searchInput = ''; applySearch()">Clear</button>
            </span>
          </label>
        </form>
        <p v-if="candidatesStatus === 'pending' || candidatesStatus === 'idle'" class="public-state"><SspWheelLoader inline label="Loading customer imports…" /></p>
        <p v-else-if="candidatesError" class="reservation-feedback is-error" role="alert">Customer imports could not be loaded. Check your session and permissions.</p>
        <template v-else-if="candidates">
          <p v-if="!candidates.imports.length" class="import-subtle" role="status">No customer imports match this page or search.</p>
          <ul v-else class="record-history" aria-label="Customer imports">
            <li v-for="item in candidates.imports" :key="item.reference">
              <div>
                <strong>{{ item.customerName }} · {{ item.customerReference }}</strong>
                <small>{{ item.reference }} · {{ item.cancelled ? 'Cancelled' : item.status }}</small>
              </div>
              <button
                v-if="item.canSelect"
                type="button"
                class="inventory-secondary"
                :disabled="saving || status === 'pending'"
                :aria-label="`Select ${item.reference} for ${item.customerName}`"
                @click="selectImport(item.reference)"
              >Select import</button>
              <span v-else class="record-history-current">Not ready for sale</span>
            </li>
          </ul>
          <nav v-if="page > 1 || candidates.hasNextPage" class="inventory-pagination" aria-label="Customer import pages">
            <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
            <span>Page {{ page }}</span>
            <button type="button" class="inventory-secondary" :disabled="!candidates.hasNextPage || page >= 100_000" @click="page++">Next</button>
          </nav>
        </template>
        <p v-if="validationError" class="reservation-feedback is-error" role="alert">{{ validationError }}</p>
        <p v-if="notice" class="reservation-feedback" role="status">{{ notice }}</p>
        <p v-if="saveError" class="reservation-feedback is-error" role="alert">{{ saveError }}</p>
        <p v-if="status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading customer import…" /></p>
        <p v-else-if="error" class="reservation-feedback is-error" role="alert">
          {{ error.statusCode === 404 ? 'No purchased customer import with an approved final price matches that reference.' : 'Could not load the import. Check your session and try again.' }}
        </p>
        <section v-else-if="reference && order" class="quotation-form-section" aria-labelledby="sale-import-order">
          <h4 id="sale-import-order">{{ order.reference }}</h4>
          <p class="import-form-note">{{ order.customerName }} · {{ order.customerReference }} · {{ order.vehicleReference }}</p>
          <dl class="record-facts">
            <div><dt>Approved final price</dt><dd>LKR {{ formatLkrForDisplay(order.finalPriceMinor) }}</dd></div>
            <div><dt>Agreed advance</dt><dd>LKR {{ formatLkrForDisplay(order.advanceMinor) }}</dd></div>
            <div><dt>Agreed down payment</dt><dd>LKR {{ formatLkrForDisplay(order.downPaymentMinor) }}</dd></div>
            <div><dt>Planned final balance</dt><dd>LKR {{ formatLkrForDisplay(order.plannedFinalMinor) }}<small>{{ settlementLabels[order.finalSettlementSource] }}</small></dd></div>
          </dl>
          <div class="reservation-detail-actions">
            <NuxtLink v-if="order.saleId" :to="`/sales/${order.saleId}`" class="inventory-secondary">View linked draft {{ order.saleReference }}</NuxtLink>
            <button v-else-if="order.canCreate" type="button" class="primary-button" :disabled="saving" @click="createDraft">{{ saving ? 'Creating…' : 'Create linked sale draft' }}</button>
            <p v-else class="import-subtle">This import is currently ineligible for a linked sale.</p>
          </div>
        </section>
      </template>
    </section>
  </main>
</template>

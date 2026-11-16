<script setup lang="ts">
import { formatLkrMinorUnits } from '../../../shared/money/lkr'
import { linkedImportSaleLookupSchema } from '../../../shared/validation/sale'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'New import-linked sale', robots: 'noindex, nofollow' })

const { data: session, status: sessionStatus } = await useFetch('/api/auth/session', {
  key: 'account-layout-session',
  server: false,
})
const canCreate = computed(() => session.value?.role === 'ceo' || session.value?.role === 'manager')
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
      <form class="flex flex-wrap items-end gap-2" @submit.prevent="findImport">
        <UFormField label="Customer import reference" :error="validationError || undefined" required>
          <UInput v-model="referenceInput" type="search" :maxlength="24" :disabled="saving || status === 'pending'" required />
        </UFormField>
        <UButton type="submit" :loading="status === 'pending'" :disabled="saving || status === 'pending'">Find import</UButton>
      </form>
      <p v-if="notice" role="status">{{ notice }}</p>
      <p v-if="saveError" role="alert" class="text-error">{{ saveError }}</p>
      <p v-if="status === 'pending'" role="status">Loading customer import…</p>
      <p v-else-if="error" role="alert" class="text-error">
        {{ error.statusCode === 404 ? 'No purchased customer import with an approved final price matches that reference.' : 'Could not load the import. Check your session and try again.' }}
      </p>
      <UCard v-else-if="reference && order">
        <template #header>
          <h2 class="font-semibold">{{ order.reference }}</h2>
          <p class="text-sm">{{ order.customerName }} · {{ order.customerReference }} · {{ order.vehicleReference }}</p>
        </template>
        <dl class="grid gap-3 sm:grid-cols-2">
          <div><dt>Approved final price</dt><dd>LKR {{ formatLkrMinorUnits(order.finalPriceMinor) }}</dd></div>
          <div><dt>Agreed advance</dt><dd>LKR {{ formatLkrMinorUnits(order.advanceMinor) }}</dd></div>
          <div><dt>Agreed down payment</dt><dd>LKR {{ formatLkrMinorUnits(order.downPaymentMinor) }}</dd></div>
          <div><dt>Planned final balance</dt><dd>LKR {{ formatLkrMinorUnits(order.plannedFinalMinor) }} · {{ settlementLabels[order.finalSettlementSource] }}</dd></div>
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

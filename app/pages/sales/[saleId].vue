<script setup lang="ts">
import { formatLkrMinorUnits } from '../../../shared/money/lkr'
import { businessTimeZone } from '../../../shared/time/colombo'
import { cancelSaleDraftSchema } from '../../../shared/validation/sale'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Sale details', robots: 'noindex, nofollow' })

const route = useRoute()
const saleId = computed(() => String(route.params.saleId))
const { data: sale, status, error, refresh } = await useFetch(
  () => `/api/sales/${saleId.value}` as const,
  { method: 'GET', server: false },
)
const cancelling = ref(false)
const reason = ref('')
const saving = ref(false)
const reloadRequired = ref(false)
const actionError = ref('')
const notice = ref('')
const settlementLabels = { customer: 'Customer', finance_company: 'Finance company', both: 'Customer and finance company' }
const roleLabels = { ceo: 'CEO', manager: 'Manager' }
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: businessTimeZone,
})

function canLeave() {
  return !saving.value && (!reason.value.trim() || window.confirm('Discard the unsaved cancellation reason?'))
}

onBeforeRouteLeave(canLeave)

function closeCancellation() {
  cancelling.value = false
  reason.value = ''
  reloadRequired.value = false
  actionError.value = ''
}

async function reloadSale() {
  closeCancellation()
  await refresh()
}

async function cancelDraft() {
  const current = sale.value
  if (!current || current.status !== 'draft' || saving.value || reloadRequired.value) return
  const input = cancelSaleDraftSchema.safeParse({ reason: reason.value })
  if (!input.success) {
    actionError.value = 'Enter a cancellation reason of up to 500 characters.'
    return
  }
  const outcome = current.importReference ? 'return its vehicle allocation to the import' : 'release its vehicle allocation'
  if (!window.confirm(`Cancel draft ${current.reference} and ${outcome}?`)) return

  saving.value = true
  actionError.value = ''
  try {
    await $fetch(`/api/sales/${current.id}/cancel`, { method: 'POST', body: input.data, retry: 0 })
    notice.value = current.importReference
      ? 'Sale draft cancelled. The vehicle allocation returned to the import.'
      : 'Sale draft cancelled and vehicle allocation released.'
    clearNuxtData('internal-sale-list')
    await reloadSale()
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    reloadRequired.value = true
    actionError.value = code === 401 || code === 403
      ? 'Sign in as CEO or Manager to cancel this draft.'
      : 'Reload the sale and check its current status before trying again.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="mx-auto max-w-3xl space-y-5 px-4 py-10">
    <UButton to="/sales" color="neutral" variant="ghost">Back to sales</UButton>
    <p v-if="notice" role="status">{{ notice }}</p>
    <p v-if="status === 'idle' || status === 'pending'" role="status">Loading sale…</p>
    <p v-else-if="error" role="alert" class="text-error">Sale unavailable. Check the reference and your permissions.</p>
    <template v-else-if="sale">
      <UCard>
        <template #header>
          <h1 class="text-xl font-semibold">{{ sale.reference }}</h1>
          <p class="text-sm capitalize">{{ sale.status }}</p>
        </template>
        <dl class="grid gap-4 sm:grid-cols-2">
          <div><dt class="font-medium">Customer</dt><dd>{{ sale.customerName }} · {{ sale.customerReference }}</dd></div>
          <div><dt class="font-medium">Vehicle</dt><dd>{{ sale.vehicleMake }} {{ sale.vehicleModel }} · {{ sale.vehicleReference }}</dd></div>
          <div><dt class="font-medium">{{ sale.importReference ? 'Approved import price' : 'Approved vehicle price basis' }}</dt><dd>LKR {{ formatLkrMinorUnits(sale.approvedPriceBasisMinor) }}</dd></div>
          <div v-if="sale.importReference"><dt class="font-medium">Linked import</dt><dd>{{ sale.importReference }}</dd></div>
          <div><dt class="font-medium">Proposed selling price</dt><dd>LKR {{ formatLkrMinorUnits(sale.sellingPriceMinor) }}</dd></div>
          <div><dt class="font-medium">Down payment</dt><dd>LKR {{ formatLkrMinorUnits(sale.downPaymentMinor) }}</dd></div>
          <div v-if="sale.importReference"><dt class="font-medium">Agreed advance</dt><dd>LKR {{ formatLkrMinorUnits(sale.advanceMinor) }}</dd></div>
          <div><dt class="font-medium">Planned final balance</dt><dd>LKR {{ formatLkrMinorUnits(sale.finalBalanceMinor) }} · {{ settlementLabels[sale.finalSettlementSource] }}</dd></div>
          <div><dt class="font-medium">Created by role</dt><dd>{{ roleLabels[sale.createdByRole] }}</dd></div>
          <div><dt class="font-medium">Draft expiry</dt><dd>{{ sale.expiresAt === null ? 'No expiry for linked import' : `${dateFormatter.format(sale.expiresAt)} (Sri Lanka time)` }}</dd></div>
          <div v-if="sale.representativeName"><dt class="font-medium">Representative</dt><dd>{{ sale.representativeName }}</dd></div>
          <div v-if="sale.cancellationReason" class="sm:col-span-2">
            <dt class="font-medium">Cancellation reason</dt>
            <dd class="whitespace-pre-wrap break-words">{{ sale.cancellationReason }}</dd>
          </div>
        </dl>
      </UCard>
      <p v-if="sale.status === 'draft' && sale.requiresNegotiatedPriceApproval">The proposed selling price requires CEO approval.</p>
      <UButton v-if="sale.status === 'draft' && !cancelling" color="error" variant="outline" @click="cancelling = true">
        Cancel draft
      </UButton>
      <UCard v-if="cancelling">
        <template #header><h2 class="font-semibold">Cancel draft</h2></template>
        <form class="space-y-4" @submit.prevent="cancelDraft">
          <UFormField label="Reason" required>
            <UTextarea v-model="reason" class="w-full" :maxlength="500" :disabled="saving || reloadRequired" required />
          </UFormField>
          <p v-if="actionError" role="alert" class="text-error">{{ actionError }}</p>
          <UButton v-if="reloadRequired" type="button" variant="outline" @click="reloadSale">Reload sale</UButton>
          <UButton v-else type="submit" color="error" :loading="saving" :disabled="saving">Confirm cancellation</UButton>
        </form>
        <template #footer>
          <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && closeCancellation()">Close form</UButton>
        </template>
      </UCard>
    </template>
  </main>
</template>

<script setup lang="ts">
import { formatLkrMinorUnits } from '../../shared/money/lkr'
import { requestSalePriceRevisionSchema } from '../../shared/validation/sale'

type SettlementSource = 'customer' | 'finance_company' | 'both'

const props = defineProps<{
  saleId: string
  invoiceVersion: number
  currentPriceMinor: number
  advanceMinor: number
  downPaymentMinor: number
  finalSettlementSource: SettlementSource
}>()
const emit = defineEmits<{ close: [], reload: [], saved: [] }>()
const defaultDownPayment = formatLkrMinorUnits(props.downPaymentMinor)
const sellingPrice = ref('')
const downPayment = ref(defaultDownPayment)
const finalSettlementSource = ref(props.finalSettlementSource)
const reason = ref('')
const saving = ref(false)
const reloadRequired = ref(false)
const error = ref('')
const settlementOptions: { label: string, value: SettlementSource }[] = [
  { label: 'Customer', value: 'customer' },
  { label: 'Finance company', value: 'finance_company' },
  { label: 'Customer and finance company', value: 'both' },
]

function canLeave() {
  const hasChanges = sellingPrice.value.trim() || reason.value.trim()
    || downPayment.value !== defaultDownPayment || finalSettlementSource.value !== props.finalSettlementSource
  return !saving.value && (!hasChanges || window.confirm('Discard this unsaved price revision request?'))
}

onBeforeRouteLeave(canLeave)

async function submit() {
  if (saving.value || reloadRequired.value) return
  const body = {
    invoiceVersion: props.invoiceVersion, sellingPrice: sellingPrice.value, downPayment: downPayment.value,
    finalSettlementSource: finalSettlementSource.value, reason: reason.value,
  }
  const input = requestSalePriceRevisionSchema.safeParse(body)
  if (!input.success) {
    error.value = input.error.issues[0]?.message ?? 'Check the price, down payment and revision reason.'
    return
  }
  if (input.data.sellingPriceMinor === props.currentPriceMinor || input.data.downPaymentMinor > input.data.sellingPriceMinor - props.advanceMinor) {
    error.value = 'Enter a different selling price that covers the existing advance and proposed down payment.'
    return
  }

  saving.value = true
  error.value = ''
  try {
    await $fetch(`/api/sales/${props.saleId}/price-revisions`, { method: 'POST', body, retry: 0 })
    emit('saved')
  } catch {
    reloadRequired.value = true
    error.value = 'Reload the sale and check its latest request before trying again.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">Request a price revision</h2></template>
    <form class="space-y-4" @submit.prevent="submit">
      <p>This request needs approval before it changes the selling price or issues a revised invoice.</p>
      <fieldset class="space-y-4" :disabled="saving || reloadRequired">
        <UFormField label="Proposed selling price (LKR)" required>
          <UInput v-model="sellingPrice" inputmode="decimal" :maxlength="17" required />
        </UFormField>
        <UFormField label="Proposed down payment (LKR)" required>
          <UInput v-model="downPayment" inputmode="decimal" :maxlength="17" required />
        </UFormField>
        <UFormField label="Final settlement source" required>
          <USelect v-model="finalSettlementSource" :items="settlementOptions" />
        </UFormField>
        <UFormField label="Revision reason" required>
          <UTextarea v-model="reason" class="w-full" :maxlength="500" required />
        </UFormField>
      </fieldset>
      <p v-if="error" role="alert" class="text-error">{{ error }}</p>
      <UButton v-if="reloadRequired" type="button" variant="outline" @click="emit('reload')">Reload sale</UButton>
      <UButton v-else type="submit" :loading="saving" :disabled="saving">Save request</UButton>
    </form>
    <template #footer>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close form</UButton>
    </template>
  </UCard>
</template>

<script setup lang="ts">
import { formatLkrMinorUnits } from '../../shared/money/lkr'
import { approveCustomerImportFinalPriceSchema } from '../../shared/validation/vehicle-import'

const props = defineProps<{
  importId: string
  reference: string
  version: number
  priceBasis: 'fixed' | 'estimated'
  agreedPriceMinor: number
  minimumPriceMinor: number
}>()
const emit = defineEmits<{ close: [], reload: [], approved: [amountMinor: number] }>()
const agreedAmount = formatLkrMinorUnits(props.agreedPriceMinor)
const amount = ref(agreedAmount)
const reason = ref('')
const saving = ref(false)
const needsReload = ref(false)
const errorMessage = ref('')

function canLeave() {
  if (saving.value) return false
  return !(amount.value !== agreedAmount || reason.value.trim()) || window.confirm('Discard the unsaved price approval?')
}

onBeforeRouteLeave(canLeave)

async function submit() {
  if (saving.value || needsReload.value) return
  const body = { version: props.version, amount: amount.value, reason: reason.value }
  const input = approveCustomerImportFinalPriceSchema.safeParse(body)
  if (!input.success) {
    errorMessage.value = 'Enter a positive LKR amount and an approval reason.'
    return
  }
  if (input.data.amount < props.minimumPriceMinor) {
    errorMessage.value = 'The final price must cover the agreed advance and down payment.'
    return
  }
  if (!window.confirm(`Approve LKR ${formatLkrMinorUnits(input.data.amount)} as the final price for ${props.reference}?`)) return

  saving.value = true
  errorMessage.value = ''
  try {
    const result = await $fetch(`/api/imports/${props.importId}/final-price`, { method: 'POST', body, retry: 0 })
    emit('approved', result.amountMinor)
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 400) {
      errorMessage.value = 'Check the selling price and approval reason.'
    } else if (code === 401 || code === 403) {
      errorMessage.value = 'Sign in as CEO to approve the price.'
    } else {
      needsReload.value = true
      errorMessage.value = 'Could not confirm approval. Reload imports and check the order before trying again.'
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Approve final price for {{ reference }}</h2>
    </template>
    <p class="mb-4">Agreed {{ priceBasis }} price LKR {{ agreedAmount }}</p>
    <form class="space-y-4" @submit.prevent="submit">
      <fieldset class="space-y-4" :disabled="saving || needsReload">
        <UFormField
          label="Final selling price (LKR)"
          :hint="priceBasis === 'fixed' ? 'Uses the agreed fixed amount' : `Minimum LKR ${formatLkrMinorUnits(minimumPriceMinor)}`"
          required
        >
          <UInput v-model="amount" inputmode="decimal" :maxlength="17" :readonly="priceBasis === 'fixed'" required />
        </UFormField>
        <UFormField label="Approval reason" required>
          <UTextarea v-model="reason" class="w-full" :maxlength="500" required />
        </UFormField>
      </fieldset>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      <UButton v-if="needsReload" type="button" variant="outline" @click="emit('reload')">Reload imports</UButton>
      <UButton v-else type="submit" :loading="saving" :disabled="saving">Approve final price</UButton>
    </form>
    <template #footer>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close price form</UButton>
    </template>
  </UCard>
</template>

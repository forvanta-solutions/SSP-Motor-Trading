<script setup lang="ts">
import { formatLkrMinorUnits, parseLkrMinorUnits, formatLkrForDisplay } from '../../../shared/money/lkr'
import { commissionPolicySchema } from '../../../shared/validation/commission-policy'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Commission policies', robots: 'noindex, nofollow' })

const effectiveDate = ref('')
const rows = ref([{ maxPriceLkr: '', ratePercent: '' }])
const saving = ref(false)
const message = ref('')
const failed = ref(false)
const { data: policies, refresh } = await useFetch('/api/commissions/policies', { server: false })

function addBracket() {
  rows.value.push({ maxPriceLkr: '', ratePercent: '' })
}

function lowerPrice(index: number) {
  if (index === 0) return '0.01'
  const previous = parseLkrMinorUnits(rows.value[index - 1]?.maxPriceLkr ?? '')
  return previous === null || previous >= Number.MAX_SAFE_INTEGER
    ? 'Enter previous upper price' : formatLkrMinorUnits(previous + 1)
}

function ratePartsPerMillion(percent: string) {
  const match = /^(?:100(?:\.0{1,4})?|\d{1,2}(?:\.\d{1,4})?)$/.exec(percent.trim())
  if (!match) return null
  const [whole, fraction = ''] = percent.trim().split('.')
  return Number(whole) * 10_000 + Number(fraction.padEnd(4, '0'))
}

async function save() {
  if (saving.value) return
  const brackets = rows.value.map((row, index) => {
    const previous = index === 0 ? 0 : parseLkrMinorUnits(rows.value[index - 1]?.maxPriceLkr ?? '')
    return {
      minPriceMinor: previous === null ? 0 : previous + 1,
      maxPriceMinor: index === rows.value.length - 1 ? null : parseLkrMinorUnits(row.maxPriceLkr),
      ratePartsPerMillion: ratePartsPerMillion(row.ratePercent),
    }
  })
  const input = commissionPolicySchema.safeParse({ effectiveDate: effectiveDate.value, brackets })
  failed.value = true
  if (!input.success) {
    message.value = 'Enter a valid effective date, consecutive price limits, and rates from 0 to 100% with up to four decimal places.'
    return
  }
  if (!window.confirm('Create this commission policy version? Its brackets will be preserved.')) return
  saving.value = true
  try {
    await $fetch('/api/commissions/policies', { method: 'POST', body: input.data })
    await refresh()
    effectiveDate.value = ''
    rows.value = [{ maxPriceLkr: '', ratePercent: '' }]
    failed.value = false
    message.value = 'Commission policy version created.'
  }
  catch {
    message.value = 'Policy could not be created. Check the effective date and reload the policy list.'
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-6 px-4 py-10">
    <h1 class="text-2xl font-semibold">Commission policies</h1>
    <UCard>
      <template #header><h2 class="font-semibold">New policy version</h2></template>
      <form class="space-y-4" @submit.prevent="save">
        <UFormField label="Effective date in Sri Lanka" required>
          <UInput v-model="effectiveDate" type="date" />
        </UFormField>
        <div v-for="(row, index) in rows" :key="index" class="grid gap-3 sm:grid-cols-3">
          <UFormField label="From LKR"><UInput :model-value="lowerPrice(index)" disabled /></UFormField>
          <UFormField v-if="index < rows.length - 1" label="Through LKR" required>
            <UInput v-model="row.maxPriceLkr" inputmode="decimal" />
          </UFormField>
          <p v-else class="self-end text-sm">No upper limit</p>
          <UFormField label="Rate percent" required><UInput v-model="row.ratePercent" inputmode="decimal" /></UFormField>
        </div>
        <div class="flex flex-wrap gap-2">
          <UButton type="button" variant="outline" :disabled="rows.length >= 50" @click="addBracket">Add bracket</UButton>
          <UButton type="submit" :loading="saving">Create version</UButton>
        </div>
        <p v-if="message" :role="failed ? 'alert' : 'status'">{{ message }}</p>
      </form>
    </UCard>
    <section class="space-y-3">
      <h2 class="font-semibold">Policy history</h2>
      <p v-if="!policies?.length" role="status">No commission policy has been created.</p>
      <UCard v-for="policy in policies" :key="policy.id">
        <p class="font-medium">Version {{ policy.version }} · Effective {{ policy.effectiveDate }}</p>
        <ul class="mt-2 space-y-1 text-sm">
          <li v-for="(bracket, index) in policy.brackets" :key="index">
            LKR {{ formatLkrForDisplay(bracket.minPriceMinor) }} to
            {{ bracket.maxPriceMinor === null ? 'above' : `LKR ${formatLkrMinorUnits(bracket.maxPriceMinor)}` }}
            at {{ (bracket.ratePartsPerMillion / 10_000).toFixed(4) }}%
          </li>
        </ul>
      </UCard>
    </section>
  </main>
</template>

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
  <main class="v1-page workspace-page">
    <header class="workspace-hero">
      <p class="eyebrow">LEADERSHIP · COMMISSIONS</p>
      <h1>Commission policy</h1>
      <p class="workspace-description">Set the commission rate for each selling-price bracket. A new version applies from its effective date.</p>
    </header>
    <div class="record-grid">
      <form class="reservation-form import-form" @submit.prevent="save">
        <div class="reservation-form-heading">
          <p class="eyebrow">NEW VERSION</p>
          <h2>New policy version</h2>
        </div>
        <label>Effective date in Sri Lanka
          <input v-model="effectiveDate" type="date" required>
        </label>
        <div v-for="(row, index) in rows" :key="index" class="commission-bracket-row">
          <label>From LKR
            <input :value="lowerPrice(index)" disabled>
          </label>
          <label v-if="index < rows.length - 1">Through LKR
            <input v-model="row.maxPriceLkr" inputmode="decimal" required>
          </label>
          <p v-else class="commission-no-limit">No upper limit</p>
          <label>Rate percent
            <input v-model="row.ratePercent" inputmode="decimal" required>
          </label>
        </div>
        <div class="reservation-detail-actions">
          <button type="button" class="inventory-secondary" :disabled="rows.length >= 50" @click="addBracket">Add bracket</button>
          <button type="submit" class="primary-button" :disabled="saving">{{ saving ? 'Saving…' : 'Create version' }}</button>
        </div>
        <p v-if="message" class="reservation-feedback" :class="{ 'is-error': failed }" :role="failed ? 'alert' : 'status'">{{ message }}</p>
      </form>
      <section class="staff-record-detail" aria-labelledby="policy-history-heading">
        <h2 id="policy-history-heading">Policy history</h2>
        <p v-if="!policies?.length" class="import-subtle" role="status">No commission policy has been created.</p>
        <article v-for="policy in policies" :key="policy.id" class="commission-policy-version">
          <strong>Version {{ policy.version }}</strong>
          <small>Effective {{ policy.effectiveDate }}</small>
          <table class="reservation-table">
            <thead><tr><th scope="col">Selling price</th><th scope="col">Rate</th></tr></thead>
            <tbody>
              <tr v-for="(bracket, index) in policy.brackets" :key="index">
                <td>
                  LKR {{ formatLkrForDisplay(bracket.minPriceMinor) }} to
                  {{ bracket.maxPriceMinor === null ? 'above' : `LKR ${formatLkrForDisplay(bracket.maxPriceMinor)}` }}
                </td>
                <td>{{ (bracket.ratePartsPerMillion / 10_000).toFixed(4) }}%</td>
              </tr>
            </tbody>
          </table>
        </article>
      </section>
    </div>
  </main>
</template>

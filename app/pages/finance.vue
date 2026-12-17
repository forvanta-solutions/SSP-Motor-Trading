<script setup lang="ts">
import { defaultFinanceTerms, estimateMonthlyPayment } from '../../shared/finance/estimate'
import type { FinanceEstimate, FinanceTerm } from '../../shared/finance/estimate'

definePageMeta({ layout: 'public' })
useSeoMeta({
  title: 'Finance calculator | SSP Motor Trading',
  description: 'Work out an indicative monthly payment for a vehicle from SSP Motor Trading.',
})

const config = useRuntimeConfig()
const route = useRoute()
const configuredTerms = config.public.financeTerms as FinanceTerm[] | undefined
const terms = configuredTerms?.length ? configuredTerms : defaultFinanceTerms

const initialPrice = typeof route.query.price === 'string' && /^\d{1,14}(\.\d{1,2})?$/.test(route.query.price)
  ? route.query.price : ''
const vehiclePrice = ref(initialPrice)
const downPayment = ref('')
const termId = ref(terms[1]?.id ?? terms[0]!.id)
const result = ref<FinanceEstimate | null>(null)

const selectedTerm = computed(() => terms.find(term => term.id === termId.value) ?? terms[0]!)
const termItems = terms.map(term => ({
  label: term.months ? `${term.label} (${term.months} months)` : term.label,
  value: term.id,
}))

watch([vehiclePrice, downPayment, termId], () => { result.value = null })

function lkr(minor: number) {
  return `LKR ${new Intl.NumberFormat('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(minor / 100)}`
}

function calculate() {
  result.value = estimateMonthlyPayment(vehiclePrice.value, downPayment.value, selectedTerm.value.monthlyPer100k)
}
</script>

<template>
  <UContainer class="max-w-5xl space-y-10 py-12 sm:py-16">
    <div class="space-y-3">
      <p class="text-sm font-semibold tracking-[0.12em] text-[#52615a] uppercase">Illustrative estimates</p>
      <h1 class="text-4xl font-semibold tracking-tight">Finance calculator</h1>
      <p class="max-w-2xl text-[#52615a]">See an indicative monthly payment based on the amount you plan to finance.</p>
    </div>

    <div class="grid gap-6 lg:grid-cols-2">
      <form class="space-y-5 rounded-2xl border border-[#d9dbd5] bg-white p-6" novalidate @submit.prevent="calculate">
        <h2 class="text-lg font-semibold">Your details</h2>
        <UFormField label="Vehicle price (LKR)" required>
          <UInput v-model="vehiclePrice" class="w-full" inputmode="decimal" placeholder="e.g. 8,500,000" />
        </UFormField>
        <UFormField label="Down payment (LKR)" hint="Cannot exceed the vehicle price">
          <UInput v-model="downPayment" class="w-full" inputmode="decimal" placeholder="0" />
        </UFormField>
        <UFormField label="Estimate term">
          <USelect v-model="termId" :items="termItems" class="w-full" />
        </UFormField>
        <p v-if="result && !result.ok" role="alert" class="text-sm text-red-700">{{ result.error }}</p>
        <UButton type="submit" size="lg" color="neutral">Calculate estimate</UButton>
      </form>

      <section class="space-y-5 rounded-2xl border border-[#d9dbd5] bg-[#eef0e9] p-6" aria-live="polite">
        <h2 class="text-lg font-semibold">Your estimate</h2>
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4">
            <dt class="text-[#52615a]">Vehicle price</dt>
            <dd>{{ result?.ok ? lkr(result.priceMinor) : '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-[#52615a]">Down payment</dt>
            <dd>{{ result?.ok ? lkr(result.downPaymentMinor) : '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-[#52615a]">Amount financed</dt>
            <dd>{{ result?.ok ? lkr(result.financedMinor) : '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-[#52615a]">Term</dt>
            <dd>{{ selectedTerm.label }}</dd>
          </div>
        </dl>
        <div class="rounded-xl bg-white p-5">
          <p class="text-sm text-[#52615a]">Estimated monthly payment</p>
          <p class="text-3xl font-semibold">{{ result?.ok ? lkr(result.monthlyMinor) : 'Calculate to view' }}</p>
          <p v-if="result?.ok" class="mt-2 text-xs text-[#52615a]">
            Based on LKR {{ selectedTerm.monthlyPer100k }} per LKR 100,000 financed.
          </p>
        </div>
      </section>
    </div>

    <aside class="space-y-3 text-sm text-[#52615a]">
      <h2 class="text-base font-semibold text-[#202522]">Important information</h2>
      <ul class="list-disc space-y-1 pl-5">
        <li>These figures are planning estimates, not a credit offer or lender quote.</li>
        <li>Actual rates, fees, eligibility and payments depend on the lender's assessment and final terms.</li>
        <li>Speed draft / OD estimates are not directly comparable with fixed-term instalments.</li>
        <li>Confirm vehicle availability and the final price with SSP Motor Trading.</li>
      </ul>
      <NuxtLink to="/vehicles" class="font-semibold text-[#202522] underline underline-offset-4">Browse vehicles</NuxtLink>
    </aside>
  </UContainer>
</template>

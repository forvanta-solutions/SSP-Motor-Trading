<script setup lang="ts">
import { defaultFinanceTerms, estimateMonthlyPayment } from '../../shared/finance/estimate'
import type { FinanceTerm } from '../../shared/finance/estimate'
import { formatLkrForDisplay, parseLkrMinorUnits } from '../../shared/money/lkr'

definePageMeta({ layout: 'public' })
useSeoMeta({
  title: 'Finance calculator | SSP Motor Trading',
  description: 'Work out an indicative monthly payment for a vehicle from SSP Motor Trading.',
})

const config = useRuntimeConfig()
const route = useRoute()
const company = config.public.company as { whatsapp?: string }
const configuredTerms = config.public.financeTerms as FinanceTerm[] | undefined
const terms = configuredTerms?.length ? configuredTerms : defaultFinanceTerms

// Amounts are typed freely; commas are added when the field loses focus.
const withCommas = (value: string) => {
  const [whole = '', cents] = value.replace(/,/g, '').split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return cents === undefined ? grouped : `${grouped}.${cents}`
}
const initialPrice = typeof route.query.price === 'string' && /^\d{1,14}(\.\d{1,2})?$/.test(route.query.price)
  ? withCommas(route.query.price.replace(/\.00$/, '')) : ''
const vehiclePrice = ref(initialPrice)
const downPayment = ref('')
const termId = ref(terms.find(term => term.months === 60)?.id ?? terms[0]!.id)
const selectedTerm = computed(() => terms.find(term => term.id === termId.value) ?? terms[0]!)
const rateText = computed(() => formatLkrForDisplay(parseLkrMinorUnits(selectedTerm.value.monthlyPer100k) ?? 0))

const result = computed(() => vehiclePrice.value.trim()
  ? estimateMonthlyPayment(vehiclePrice.value, downPayment.value, selectedTerm.value.monthlyPer100k)
  : null)
const downPercent = computed(() => (result.value?.ok ? `${Math.round(result.value.downPaymentMinor / result.value.priceMinor * 100)}%` : '0%'))

function tidy(field: 'price' | 'down') {
  const target = field === 'price' ? vehiclePrice : downPayment
  if (/^[\d,]*(\.\d{0,2})?$/.test(target.value.trim())) target.value = withCommas(target.value.trim())
}

const whatsappLink = computed(() => {
  const digits = (company.whatsapp || '').replace(/\D/g, '')
  if (!digits) return ''
  const text = result.value?.ok
    ? `Hi SSP, I'd like to ask about finance for a vehicle around LKR ${formatLkrForDisplay(result.value.priceMinor)}.`
    : 'Hi SSP, I\'d like to ask about vehicle finance.'
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
})

const inputClass = 'min-h-[50px] w-full rounded-xl border border-[#cfd3d8] bg-white px-3.5 text-[17px] font-semibold text-ssp-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ssp-red'
</script>

<template>
  <div class="bg-ssp-paper">
    <div class="ssp-page-head -mt-[4.75rem] pt-[4.75rem] text-white sm:-mt-24 sm:pt-24">
      <section class="mx-auto flex max-w-[1200px] flex-col gap-3 px-6 pt-10 pb-12 sm:pt-12 sm:pb-14">
        <nav aria-label="Breadcrumb" class="mb-1 text-sm text-[#b9bec5]">
          <NuxtLink to="/" class="hover:text-white">Home</NuxtLink> / Finance calculator
        </nav>
        <h1 class="font-display text-[clamp(2.75rem,5.2vw,4.4rem)] leading-[0.95] font-bold tracking-[-0.02em]">Finance calculator</h1>
        <p class="max-w-[660px] leading-relaxed text-[#b9bec5]">See what a vehicle could cost each month. Change the price, the down payment and the period.</p>
      </section>
    </div>

    <section class="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 pt-6 pb-16 lg:flex-row lg:items-start">
      <form class="flex min-w-0 flex-1 flex-col gap-5 rounded-3xl border border-ssp-line bg-white p-8" novalidate @submit.prevent>
        <h2 class="font-display text-2xl font-bold">Your vehicle</h2>
        <label class="flex flex-col gap-1.5 text-[13px] font-semibold text-ssp-muted">
          Vehicle price (LKR)
          <input v-model="vehiclePrice" inputmode="decimal" autocomplete="off" placeholder="e.g. 8,500,000" maxlength="20" :class="inputClass" @blur="tidy('price')">
        </label>
        <label class="flex flex-col gap-1.5 text-[13px] font-semibold text-ssp-muted">
          Down payment (LKR)
          <span class="flex gap-2">
            <input v-model="downPayment" inputmode="decimal" autocomplete="off" placeholder="0" maxlength="20" :class="inputClass" class="flex-1" @blur="tidy('down')">
            <span class="flex min-w-[72px] items-center justify-center rounded-xl bg-ssp-paper text-[15px] text-ssp-ink" aria-label="Down payment as a share of the price">{{ downPercent }}</span>
          </span>
          <span class="font-normal">The down payment depends on the vehicle. Ask us for the amount on the car you like.</span>
        </label>
        <fieldset>
          <legend class="mb-2.5 text-[13px] font-semibold text-ssp-muted">Repayment period</legend>
          <div class="flex flex-wrap gap-2.5">
            <label
              v-for="term in terms"
              :key="term.id"
              class="flex min-h-12 cursor-pointer items-center rounded-full border-[1.5px] border-ssp-ink px-5 font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ssp-red"
              :class="termId === term.id ? 'bg-ssp-ink text-white' : 'bg-white text-ssp-ink hover:bg-ssp-paper'">
              <input v-model="termId" type="radio" name="term" :value="term.id" class="sr-only">
              {{ term.label }}
            </label>
          </div>
        </fieldset>
        <p v-if="result && !result.ok" role="alert" class="rounded-xl bg-[#fdecee] px-4 py-3 text-sm text-[#7a0d19]">{{ result.error }}</p>
        <NuxtLink to="/vehicles" class="text-[15px] font-semibold underline underline-offset-4">Pick a vehicle from our stock to fill in the price</NuxtLink>
      </form>

      <div class="flex flex-col gap-4 lg:w-[400px] lg:shrink-0">
        <div class="overflow-hidden rounded-3xl border border-ssp-line bg-white">
          <div class="flex flex-col gap-1.5 bg-ssp-ink p-7 text-white" aria-live="polite">
            <span class="text-sm text-[#c3c7cc]">Estimated monthly payment</span>
            <strong class="font-display text-[44px] leading-tight tracking-tight">
              {{ result?.ok ? `LKR ${formatLkrForDisplay(result.monthlyMinor)}` : 'LKR —' }}
            </strong>
            <span class="text-sm text-[#c3c7cc]">
              <template v-if="!result?.ok">Enter a vehicle price to see your estimate</template>
              <template v-else-if="selectedTerm.months">for {{ selectedTerm.months }} months</template>
              <template v-else>{{ selectedTerm.label }}, not a fixed-term instalment</template>
            </span>
          </div>
          <dl class="flex flex-col gap-3 px-7 py-5 text-[15px]">
            <div class="flex justify-between gap-3 border-b border-[#f0eeea] pb-2.5">
              <dt class="text-ssp-muted">Vehicle price</dt><dd class="font-semibold">{{ result?.ok ? `LKR ${formatLkrForDisplay(result.priceMinor)}` : '—' }}</dd>
            </div>
            <div class="flex justify-between gap-3 border-b border-[#f0eeea] pb-2.5">
              <dt class="text-ssp-muted">Down payment</dt><dd class="font-semibold">{{ result?.ok ? `LKR ${formatLkrForDisplay(result.downPaymentMinor)}` : '—' }}</dd>
            </div>
            <div class="flex justify-between gap-3 border-b border-[#f0eeea] pb-2.5">
              <dt class="text-ssp-muted">Amount financed</dt><dd class="font-semibold">{{ result?.ok ? `LKR ${formatLkrForDisplay(result.financedMinor)}` : '—' }}</dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="text-ssp-muted">Rate</dt><dd class="text-right font-semibold">LKR {{ rateText }} a month per LKR 100,000</dd>
            </div>
          </dl>
          <div class="flex flex-col gap-2.5 px-7 pb-7">
            <NuxtLink to="/enquire" class="flex min-h-[50px] items-center justify-center rounded-full bg-ssp-red font-semibold text-white hover:bg-ssp-red-dark">Ask us about finance</NuxtLink>
            <a v-if="whatsappLink" :href="whatsappLink" target="_blank" rel="noopener" class="text-center font-semibold underline underline-offset-4">Or message us on WhatsApp</a>
          </div>
        </div>
        <div role="note" class="flex flex-col gap-1.5 rounded-[20px] border border-ssp-line bg-white px-6 py-5 text-sm leading-relaxed text-ssp-muted">
          <strong class="text-ssp-ink">Good to know</strong>
          <span>This is an estimate for planning, not an offer. The final rate, fees and approval come from the finance company.</span>
          <span>Speed draft / OD figures are not the same as a fixed monthly instalment.</span>
        </div>
      </div>
    </section>
  </div>
</template>

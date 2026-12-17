<script setup lang="ts">
definePageMeta({ layout: 'public' })
useSeoMeta({
  title: 'About SSP Motor Trading',
  description: 'SSP Motor Trading imports and sells vehicles in Sri Lanka, with finance help and import tracking, from our showroom on Kandy - Colombo Rd.',
})

const company = useRuntimeConfig().public.company as { phone?: string, address?: string, hours?: string }
const phoneLink = company.phone ? `tel:${company.phone.replace(/[^\d+]/g, '')}` : ''

const facts = computed(() => [
  { title: 'Rated 5.0', text: 'by our customers on Google' },
  company.hours ? { title: 'Open every day', text: company.hours.replace(/^Open every day,?\s*/i, '') } : { title: 'Visit any day', text: 'our showroom team will help' },
  { title: 'Import, sales, finance', text: 'all handled in one place' },
])
const services = [
  { title: 'Imports from Japan', text: 'Tell us the car you want. We find it, buy it, ship it and clear it through customs.', link: '/import-request', action: 'Request a quote' },
  { title: 'Showroom stock', text: 'Browse cars that are already here or arriving soon, with real photos and prices.', link: '/vehicles', action: 'See our vehicles' },
  { title: 'Finance help', text: 'Work out a monthly payment, then talk to us about arranging finance.', link: '/finance', action: 'Try the calculator' },
  { title: 'Track your import', text: 'Follow every step from the order to the day it reaches our branch.', link: '/track-import', action: 'Track a vehicle' },
]
</script>

<template>
  <div class="bg-ssp-paper">
    <div class="ssp-page-head -mt-[4.75rem] pt-[4.75rem] text-white sm:-mt-24 sm:pt-24">
      <section class="mx-auto flex max-w-[1200px] flex-col gap-3 px-6 pt-10 pb-12 sm:pt-12 sm:pb-14">
        <nav aria-label="Breadcrumb" class="mb-1 text-sm text-[#b9bec5]">
          <NuxtLink to="/" class="hover:text-white">Home</NuxtLink> / About
        </nav>
        <h1 class="font-display text-[clamp(2.75rem,5.2vw,4.4rem)] leading-[0.95] font-bold tracking-[-0.02em]">About SSP Motor Trading</h1>
        <p class="max-w-[680px] leading-relaxed text-[#b9bec5]">
          A vehicle importer and dealer<template v-if="company.address"> on {{ company.address.replace(/,\s*Sri Lanka$/i, '').replace(/^\d+\s*/, '') }}</template>,
          helping customers find, finance and register the right vehicle.
        </p>
      </section>
    </div>

    <section class="mx-auto grid max-w-[1200px] gap-6 px-6 pt-6 pb-10 lg:grid-cols-[1.4fr_1fr]">
      <div class="flex min-h-[320px] items-center justify-center overflow-hidden rounded-3xl bg-black p-10">
        <img src="/brand/ssp-logo@2x.webp" alt="SSP Motor Trading" width="560" height="265" class="h-auto w-full max-w-[520px]">
      </div>
      <div class="flex flex-col justify-between gap-6 rounded-3xl bg-ssp-ink p-8 text-white">
        <span aria-hidden="true" class="font-display text-[96px] leading-none font-black tracking-[-0.06em] text-white/10 italic">SSP</span>
        <dl class="flex flex-col gap-5">
          <div v-for="fact in facts" :key="fact.title" class="flex flex-col gap-0.5 border-l-2 border-ssp-red pl-4">
            <dt class="font-display text-xl font-bold">{{ fact.title }}</dt>
            <dd class="text-[#c3c7cc]">{{ fact.text }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="mx-auto grid max-w-[1200px] gap-6 px-6 pb-10 lg:grid-cols-[1.4fr_1fr]">
      <div class="flex flex-col gap-4 rounded-3xl border border-ssp-line bg-white p-8">
        <h2 class="font-display text-[28px] font-bold">Our story</h2>
        <p class="leading-relaxed text-[#2e3338]">
          SSP Motor Trading started with a simple idea: buying a car should be clear from the first question to the day you drive away.
          We import vehicles from Japan to order, keep a showroom of cars that are ready to see and drive, and help customers plan how to pay for them.
        </p>
        <p class="leading-relaxed text-[#2e3338]">
          Every import gets a reference you can track online, so you always know where your car is. When it reaches our branch, we call you,
          walk you through the paperwork and hand over the keys.
        </p>
      </div>
      <div class="flex flex-col gap-3 rounded-3xl border border-ssp-line bg-white p-8">
        <h2 class="font-display text-[22px] font-bold">Come and see us</h2>
        <span v-if="company.address" class="text-ssp-muted">{{ company.address }}</span>
        <span v-if="company.hours" class="text-ssp-muted">{{ company.hours }}</span>
        <a v-if="phoneLink" :href="phoneLink" class="font-semibold underline underline-offset-4">{{ company.phone }}</a>
        <div class="mt-2 flex flex-wrap gap-3">
          <NuxtLink to="/appointments/request" class="flex min-h-12 items-center rounded-full bg-ssp-red px-5 font-semibold text-white hover:bg-ssp-red-dark">Book a visit</NuxtLink>
          <NuxtLink to="/contact" class="flex min-h-12 items-center rounded-full border-[1.5px] border-ssp-ink px-5 font-semibold hover:bg-ssp-ink hover:text-white">Contact us</NuxtLink>
        </div>
      </div>
    </section>

    <section aria-labelledby="services-title" class="mx-auto max-w-[1200px] px-6 pb-16">
      <h2 id="services-title" class="mb-5 font-display text-[28px] font-bold">What we do</h2>
      <ul class="divide-y divide-ssp-line rounded-3xl border border-ssp-line bg-white px-6 sm:px-8">
        <li v-for="service in services" :key="service.title">
          <NuxtLink :to="service.link" class="group grid gap-1 py-5 sm:grid-cols-[220px_1fr_auto] sm:items-center sm:gap-6">
            <h3 class="font-display text-lg font-bold group-hover:text-ssp-red">{{ service.title }}</h3>
            <p class="text-[15px] text-ssp-muted">{{ service.text }}</p>
            <span class="text-sm font-semibold underline underline-offset-4">{{ service.action }}</span>
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>

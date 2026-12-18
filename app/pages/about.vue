<script setup lang="ts">
definePageMeta({ layout: 'public' })
useSeoMeta({
  title: 'About SSP Motor Trading',
  description: 'SSP Motor Trading imports and sells vehicles in Sri Lanka, with finance help and import tracking, from our showroom on Kandy - Colombo Rd.',
})

const company = useRuntimeConfig().public.company as { phone?: string, address?: string, hours?: string }
const phoneLink = company.phone ? `tel:${company.phone.replace(/[^\d+]/g, '')}` : ''
const directionsLink = company.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`SSP Motor Trading, ${company.address}`)}` : ''
const street = company.address ? company.address.replace(/,\s*Sri Lanka$/i, '').replace(/^\d+\s*/, '') : ''
const hoursText = company.hours ? company.hours.replace(/^Open\s*/i, '').replace(/^every day,?\s*/i, 'every day from ') : ''

// Dealership footage and photos. Leave empty until the real files are added under public/about/,
// then list them here. The header falls back to a car cutout and the photo row stays hidden.
const headerVideo = ''
const headerPoster = ''
const photos: Array<{ src: string, alt: string }> = []

// Facts already shown elsewhere on the site. Add years here once the owner confirms them.
const timeline = [
  { title: 'Imports from Japan', text: 'Cars found and bought at auction in Japan, shipped to Colombo.' },
  { title: 'Our showroom', text: street ? `The ${street} branch, open to walk-in customers.` : 'Our branch, open to walk-in customers.' },
  { title: 'Online tracking', text: 'Customers follow their import step by step.' },
  { title: 'Today', text: 'Rated 5.0 by our customers on Google.' },
]
</script>

<template>
  <div>
    <section class="relative isolate -mt-[82px] overflow-hidden bg-[#0b0c0e] text-white sm:-mt-[98px]">
      <video
        v-if="headerVideo"
        :src="headerVideo"
        :poster="headerPoster || undefined"
        autoplay
        muted
        loop
        playsinline
        aria-hidden="true"
        class="absolute inset-0 -z-10 size-full object-cover opacity-60" />
      <template v-else>
        <div aria-hidden="true" class="absolute inset-0 -z-10 bg-[radial-gradient(60%_90%_at_75%_80%,#24272c,#0b0c0e_70%)]" />
        <img src="/hero/mercedes-g63-black.webp" alt="" aria-hidden="true" width="1200" height="800" class="absolute right-[-4%] bottom-[-14%] -z-10 hidden w-[52%] max-w-[760px] lg:block">
      </template>
      <div aria-hidden="true" class="absolute inset-0 -z-10 bg-gradient-to-r from-[#0b0c0e]/85 via-[#0b0c0e]/40 to-transparent" />

      <div class="mx-auto flex min-h-[420px] max-w-[1200px] flex-col justify-end gap-4 px-6 pt-36 pb-14 sm:min-h-[500px]">
        <nav aria-label="Breadcrumb" class="text-sm text-[#b4b8be]">
          <NuxtLink to="/" class="hover:text-white">Home</NuxtLink> / About
        </nav>
        <h1 class="max-w-[760px] font-display text-[40px] leading-[1.02] font-black tracking-[-0.03em] sm:text-[60px]">
          We import, sell and hand over every car ourselves.
        </h1>
        <p v-if="street" class="max-w-[560px] text-lg leading-relaxed text-[#d6d8db]">
          A dealership on {{ street }}<template v-if="hoursText">, open {{ hoursText }}</template>.
        </p>
      </div>
    </section>

    <section class="mx-auto grid max-w-[1200px] gap-12 px-6 py-16 lg:grid-cols-2 lg:gap-16 lg:py-20">
      <div class="flex flex-col gap-4">
        <h2 class="font-display text-[34px] leading-tight font-bold tracking-tight">Our story</h2>
        <p class="text-lg leading-relaxed text-[#2e3338]">
          SSP Motor Trading started with a simple idea: buying a car should be clear from the first question to the day you drive away.
          We import vehicles from Japan to order, keep a showroom of cars that are ready to see and drive, and help customers plan how to pay for them.
        </p>
        <p class="text-lg leading-relaxed text-[#2e3338]">
          Every import gets a reference you can track online, so you always know where your car is. When it reaches our branch, we call you,
          walk you through the paperwork and hand over the keys.
        </p>
      </div>

      <ol class="relative flex flex-col gap-9 border-l-2 border-ssp-ink pl-8">
        <li v-for="item in timeline" :key="item.title" class="relative">
          <span aria-hidden="true" class="absolute top-2 -left-[39px] size-3.5 rounded-full bg-ssp-red ring-4 ring-white" />
          <h3 class="font-display text-[22px] font-bold">{{ item.title }}</h3>
          <p class="text-ssp-muted">{{ item.text }}</p>
        </li>
      </ol>
    </section>

    <section v-if="photos.length" aria-label="Photos from the dealership" class="mx-auto grid max-w-[1200px] gap-4 px-6 pb-16 sm:grid-cols-[2fr_1fr_1fr]">
      <img
        v-for="photo in photos.slice(0, 3)"
        :key="photo.src"
        :src="photo.src"
        :alt="photo.alt"
        loading="lazy"
        class="aspect-[4/3] size-full rounded-2xl object-cover sm:aspect-auto sm:h-[300px]">
    </section>

    <section class="mx-auto max-w-[1200px] px-6 pb-20">
      <div class="flex flex-col gap-6 rounded-3xl bg-ssp-paper p-8 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex flex-col gap-1.5">
          <h2 class="font-display text-[30px] font-bold tracking-tight">Come and see us</h2>
          <p class="text-ssp-muted">
            <span v-if="company.address">{{ company.address }}</span>
            <span v-if="company.hours"><br class="sm:hidden"><span class="hidden sm:inline"> · </span>{{ company.hours }}</span>
            <span v-if="phoneLink"><br class="sm:hidden"><span class="hidden sm:inline"> · </span><a :href="phoneLink" class="font-semibold text-ssp-ink underline underline-offset-4">{{ company.phone }}</a></span>
          </p>
        </div>
        <div class="flex flex-wrap gap-3">
          <NuxtLink to="/appointments/request" class="flex min-h-12 items-center rounded-full bg-ssp-red px-6 font-semibold text-white hover:bg-ssp-red-dark">Book a visit</NuxtLink>
          <a v-if="directionsLink" :href="directionsLink" target="_blank" rel="noopener" class="flex min-h-12 items-center rounded-full border-[1.5px] border-ssp-ink px-6 font-semibold hover:bg-ssp-ink hover:text-white">Get directions</a>
        </div>
      </div>
    </section>
  </div>
</template>

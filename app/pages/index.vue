<script setup lang="ts">
definePageMeta({ layout: 'public' })
const { data: publishedHero } = await useFetch('/api/public/home-hero')
const { data: publishedApproach } = await useFetch('/api/public/home-approach')
useSeoMeta({
  title: 'SSP Motor Trading | Vehicles and imports in Sri Lanka',
  description: 'Explore vehicle trading and customer-specific import services from SSP Motor Trading (Pvt) Ltd in Sri Lanka.',
})

const services = [
  {
    number: '01', title: 'Vehicle catalogue',
    description: 'View published vehicles and their current availability when browsing the SSP catalogue.',
  },
  {
    number: '02', title: 'Customer-specific imports',
    description: 'Discuss the vehicle you are looking for and follow its import progress through the agreed stages.',
  },
  {
    number: '03', title: 'Showroom visits',
    description: 'Arrange a showroom visit or test drive to explore an eligible vehicle in person.',
  },
]
</script>

<template>
  <div>
    <section class="relative overflow-hidden bg-[#202b28] text-[#f8f7f3]">
      <div class="pointer-events-none absolute -right-28 top-12 h-96 w-96 rounded-full border border-white/15 sm:h-[34rem] sm:w-[34rem]" aria-hidden="true" />
      <div class="pointer-events-none absolute -right-8 top-32 h-72 w-72 rounded-full border border-white/10 sm:h-[25rem] sm:w-[25rem]" aria-hidden="true" />
      <UContainer class="relative grid gap-10 py-24 sm:py-32 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-end">
        <div class="max-w-3xl space-y-7">
          <p class="text-xs font-semibold tracking-[0.32em] text-[#d5cba9] uppercase">Sri Lanka · Vehicle trading</p>
          <h1 class="text-5xl font-semibold leading-tight tracking-tight sm:text-6xl lg:text-7xl">
            {{ publishedHero?.title || 'SSP Motor Trading' }}
          </h1>
          <p class="max-w-xl text-lg leading-relaxed text-[#e1e7e0] sm:text-xl">
            {{ publishedHero?.body || 'Explore vehicles, discuss a customer-specific import, or plan a showroom visit with our team.' }}
          </p>
          <a
            href="#services"
            class="inline-flex min-h-12 items-center rounded-full bg-[#e5d5ab] px-6 font-semibold text-[#202b28] hover:bg-[#f2e5c4] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e5d5ab]">
            Explore what we do <span class="ml-3" aria-hidden="true">↗</span>
          </a>
        </div>
        <div class="hidden border-l border-white/20 pl-8 lg:block">
          <p class="text-xs font-semibold tracking-[0.25em] text-[#d5cba9] uppercase">A clear journey</p>
          <p class="mt-4 max-w-xs text-lg leading-relaxed text-[#e1e7e0]">
            From finding a vehicle to its final handover, each step has a defined place in the process.
          </p>
        </div>
      </UContainer>
    </section>

    <section id="services" class="scroll-mt-8 py-20 sm:py-28">
      <UContainer>
        <div class="mb-10 max-w-2xl space-y-4">
          <p class="text-xs font-semibold tracking-[0.25em] text-[#586b5e] uppercase">What we do</p>
          <h2 class="text-3xl font-semibold tracking-tight sm:text-4xl">A vehicle journey that fits your plans</h2>
          <p class="leading-relaxed text-[#52615a]">Explore the ways to work with SSP Motor Trading.</p>
        </div>
        <div class="grid gap-4 md:grid-cols-3">
          <article
            v-for="service in services" :key="service.number"
            class="flex min-h-72 flex-col justify-between rounded-2xl border border-[#d9dbd5] bg-white p-7">
            <span class="text-sm font-semibold text-[#7b8c7f]">{{ service.number }}</span>
            <div>
              <h3 class="text-xl font-semibold">{{ service.title }}</h3>
              <p class="mt-3 leading-relaxed text-[#52615a]">{{ service.description }}</p>
            </div>
          </article>
        </div>
      </UContainer>
    </section>

    <section id="approach" class="scroll-mt-8 bg-[#e9ece5] py-20 sm:py-28">
      <UContainer class="grid gap-10 lg:grid-cols-2 lg:gap-20">
        <div class="space-y-4">
          <p class="text-xs font-semibold tracking-[0.25em] text-[#586b5e] uppercase">Our approach</p>
          <h2 class="max-w-xl text-3xl font-semibold tracking-tight sm:text-4xl">
            {{ publishedApproach?.title || 'Understand the vehicle. Follow the process.' }}
          </h2>
        </div>
        <div class="space-y-6 leading-relaxed text-[#46564e]">
          <p class="whitespace-pre-wrap">{{ publishedApproach?.body || 'SSP Motor Trading works with local vehicle sales and customer-specific imports.' }}</p>
          <p>For an import, the vehicle requirements and payment stages are agreed before the purchase. For a sale, the vehicle is handed over only after the agreed selling price has been fully settled and verified.</p>
        </div>
      </UContainer>
    </section>
  </div>
</template>

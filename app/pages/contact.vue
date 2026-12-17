<script setup lang="ts">
definePageMeta({ layout: 'public' })
useSeoMeta({
  title: 'Contact us | SSP Motor Trading',
  description: 'Contact SSP Motor Trading about vehicles, imports, visits and finance.',
})

const company = useRuntimeConfig().public.company as {
  phone?: string
  whatsapp?: string
  email?: string
  address?: string
  hours?: string
}

const phoneDigits = (company.phone ?? '').replace(/[^\d+]/g, '')
const phoneHref = /^\+?\d{7,15}$/.test(phoneDigits) ? `tel:${phoneDigits}` : ''
const whatsappDigits = (company.whatsapp ?? '').replace(/\D/g, '')
const whatsappHref = /^\d{7,15}$/.test(whatsappDigits)
  ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent('Hello SSP Motor Trading, I would like to ask about a vehicle.')}`
  : ''
const email = company.email?.trim() ?? ''
const emailHref = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? `mailto:${email}` : ''
const hasDirectContact = Boolean(phoneHref || whatsappHref || emailHref || company.address)
</script>

<template>
  <UContainer class="max-w-5xl space-y-10 py-12 sm:py-16">
    <div class="space-y-3">
      <p class="text-sm font-semibold tracking-[0.12em] text-[#52615a] uppercase">Contact</p>
      <h1 class="text-4xl font-semibold tracking-tight">Let's talk vehicles.</h1>
      <p class="max-w-2xl text-[#52615a]">Ask about a listing, an import, a visit or finance. Include the vehicle reference if you have one.</p>
    </div>

    <div class="grid gap-6 lg:grid-cols-2">
      <section class="space-y-5 rounded-2xl border border-[#d9dbd5] bg-white p-6">
        <h2 class="text-lg font-semibold">Get in touch</h2>
        <dl v-if="hasDirectContact" class="space-y-4">
          <div v-if="phoneHref">
            <dt class="text-sm text-[#52615a]">Telephone</dt>
            <dd><a :href="phoneHref" class="font-semibold underline underline-offset-4">{{ company.phone }}</a></dd>
          </div>
          <div v-if="whatsappHref">
            <dt class="text-sm text-[#52615a]">WhatsApp</dt>
            <dd><a :href="whatsappHref" target="_blank" rel="noopener" class="font-semibold underline underline-offset-4">Message us on WhatsApp</a></dd>
          </div>
          <div v-if="emailHref">
            <dt class="text-sm text-[#52615a]">Email</dt>
            <dd><a :href="emailHref" class="font-semibold underline underline-offset-4">{{ email }}</a></dd>
          </div>
          <div v-if="company.address">
            <dt class="text-sm text-[#52615a]">Showroom</dt>
            <dd class="whitespace-pre-line">{{ company.address }}</dd>
          </div>
          <div v-if="company.hours">
            <dt class="text-sm text-[#52615a]">Opening hours</dt>
            <dd class="whitespace-pre-line">{{ company.hours }}</dd>
          </div>
        </dl>
        <p v-else class="text-[#52615a]">Send us an enquiry and our team will reply using your preferred contact method.</p>
      </section>

      <section class="space-y-4 rounded-2xl border border-[#d9dbd5] bg-[#eef0e9] p-6">
        <h2 class="text-lg font-semibold">How can we help?</h2>
        <ul class="space-y-3">
          <li><NuxtLink to="/enquire" class="font-semibold underline underline-offset-4">Send an enquiry</NuxtLink></li>
          <li><NuxtLink to="/appointments/request" class="font-semibold underline underline-offset-4">Book a showroom visit or test drive</NuxtLink></li>
          <li><NuxtLink to="/import-request" class="font-semibold underline underline-offset-4">Request a vehicle import</NuxtLink></li>
          <li><NuxtLink to="/finance" class="font-semibold underline underline-offset-4">Estimate your finance payments</NuxtLink></li>
        </ul>
      </section>
    </div>
  </UContainer>
</template>

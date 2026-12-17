<script setup lang="ts">
const company = useRuntimeConfig().public.company as { phone?: string, whatsapp?: string, email?: string, address?: string, hours?: string }
const phoneHref = computed(() => {
  const digits = (company.phone ?? '').replace(/[^\d+]/g, '')
  return /^\+?\d{7,15}$/.test(digits) ? `tel:${digits}` : ''
})
const whatsappHref = computed(() => {
  const digits = (company.whatsapp ?? '').replace(/\D/g, '')
  return /^\d{7,15}$/.test(digits) ? `https://wa.me/${digits}` : ''
})
const explore = [
  { label: 'Vehicles', to: '/vehicles' },
  { label: 'Finance calculator', to: '/finance' },
  { label: 'Track vehicle', to: '/track-import' },
  { label: 'Book a visit', to: '/appointments/request' },
  { label: 'Request an import', to: '/import-request' },
  { label: 'About SSP', to: '/about' },
  { label: 'Questions and answers', to: '/faq' },
]
</script>

<template>
  <footer class="bg-black text-[#c3c7cc]">
    <div class="mx-auto grid max-w-[1200px] gap-8 px-6 pt-12 pb-7 sm:grid-cols-2 lg:grid-cols-4">
      <div class="flex flex-col gap-3">
        <NuxtLink to="/" class="self-start" aria-label="SSP Motor Trading home">
          <img src="/brand/ssp-logo.webp" srcset="/brand/ssp-logo.webp 1x, /brand/ssp-logo@2x.webp 2x" alt="SSP Motor Trading" width="240" height="114" loading="lazy" class="h-auto w-[240px]">
        </NuxtLink>
        <p class="text-sm leading-relaxed">Vehicle import, sales and finance.</p>
      </div>
      <nav aria-label="Footer" class="flex flex-col gap-2 text-sm">
        <p class="text-[15px] font-semibold text-white">Explore</p>
        <NuxtLink v-for="link in explore" :key="link.to" :to="link.to" class="hover:text-white">{{ link.label }}</NuxtLink>
      </nav>
      <div class="flex flex-col gap-2 text-sm">
        <p class="text-[15px] font-semibold text-white">Visit us</p>
        <p v-if="company.address" class="whitespace-pre-line">{{ company.address }}</p>
        <p v-if="company.hours">{{ company.hours }}</p>
        <NuxtLink to="/contact" class="hover:text-white">Directions and contact</NuxtLink>
      </div>
      <div class="flex flex-col gap-2 text-sm">
        <p class="text-[15px] font-semibold text-white">Talk to us</p>
        <a v-if="phoneHref" :href="phoneHref" class="font-semibold text-white">{{ company.phone }}</a>
        <a v-if="whatsappHref" :href="whatsappHref" target="_blank" rel="noopener" class="hover:text-white">WhatsApp</a>
        <a v-if="company.email" :href="`mailto:${company.email}`" class="break-all hover:text-white">{{ company.email }}</a>
      </div>
    </div>
    <div class="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 border-t border-[#2a2d32] px-6 pt-5 pb-7 text-[13px] text-[#9ca1a8]">
      <p>SSP Motor Trading (Pvt) Ltd</p>
      <NuxtLink to="/sign-in" class="hover:text-white">Team sign in</NuxtLink>
    </div>
  </footer>
</template>

<script setup lang="ts">
const route = useRoute()
const menuOpen = ref(false)

const leftLinks = [
  { label: 'Home', to: '/' },
  { label: 'Vehicles', to: '/vehicles' },
  { label: 'Finance', to: '/finance' },
  { label: 'About', to: '/about' },
]
const rightLinks = [
  { label: 'Track vehicle', to: '/track-import' },
  { label: 'Contact', to: '/contact' },
]
const allLinks = [...leftLinks, ...rightLinks]

function isActive(to: string) {
  return to === '/' ? route.path === '/' : route.path === to || route.path.startsWith(`${to}/`)
}

watch(() => route.fullPath, () => { menuOpen.value = false })
</script>

<template>
  <div class="sticky top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-4">
    <div class="mx-auto max-w-[1200px] rounded-[28px] border border-ssp-line bg-white/92 shadow-[0_10px_30px_rgba(18,20,23,0.10)] backdrop-blur-md lg:rounded-full">
      <div class="flex items-center justify-between gap-4 py-2 pr-2 pl-5 lg:pl-7">
        <nav aria-label="Main" class="hidden flex-1 items-center gap-7 text-[15px] font-medium lg:flex">
          <NuxtLink
            v-for="link in leftLinks"
            :key="link.to"
            :to="link.to"
            :aria-current="isActive(link.to) ? 'page' : undefined"
            class="py-2.5 transition-colors hover:text-ssp-red"
            :class="isActive(link.to) ? 'shadow-[inset_0_-2px_0_#d4192c]' : ''">
            {{ link.label }}
          </NuxtLink>
        </nav>

        <NuxtLink to="/" aria-label="SSP Motor Trading home" class="flex shrink-0 items-center py-1">
          <img src="/brand/ssp-logo-cutout.webp" srcset="/brand/ssp-logo-cutout.webp 1x, /brand/ssp-logo-cutout@2x.webp 2x" alt="SSP Motor Trading" width="200" height="85" fetchpriority="high" class="h-11 w-auto sm:h-14">
        </NuxtLink>

        <div class="hidden flex-1 items-center justify-end gap-7 text-[15px] font-medium lg:flex">
          <NuxtLink
            v-for="link in rightLinks"
            :key="link.to"
            :to="link.to"
            :aria-current="isActive(link.to) ? 'page' : undefined"
            class="py-2.5 transition-colors hover:text-ssp-red"
            :class="isActive(link.to) ? 'shadow-[inset_0_-2px_0_#d4192c]' : ''">
            {{ link.label }}
          </NuxtLink>
          <NuxtLink to="/import-request" class="inline-flex min-h-11 items-center rounded-full bg-ssp-red px-5 font-semibold text-white transition-colors hover:bg-ssp-red-dark">
            Request a quote
          </NuxtLink>
        </div>

        <button
          type="button"
          class="inline-flex size-11 items-center justify-center rounded-full bg-ssp-ink text-white lg:hidden"
          :aria-expanded="menuOpen"
          aria-controls="public-mobile-menu"
          :aria-label="menuOpen ? 'Close menu' : 'Open menu'"
          @click="menuOpen = !menuOpen">
          <svg aria-hidden="true" viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path v-if="menuOpen" d="M6 6l12 12M18 6L6 18" />
            <path v-else d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </div>

      <nav v-if="menuOpen" id="public-mobile-menu" aria-label="Main" class="flex flex-col gap-1 border-t border-ssp-line px-4 pt-2 pb-4 lg:hidden">
        <NuxtLink
          v-for="link in allLinks"
          :key="link.to"
          :to="link.to"
          :aria-current="isActive(link.to) ? 'page' : undefined"
          class="rounded-2xl px-3 py-3 text-base font-medium"
          :class="isActive(link.to) ? 'bg-ssp-paper text-ssp-red' : ''">
          {{ link.label }}
        </NuxtLink>
        <NuxtLink to="/import-request" class="mt-2 inline-flex min-h-12 items-center justify-center rounded-full bg-ssp-red font-semibold text-white">
          Request a quote
        </NuxtLink>
      </nav>
    </div>
  </div>
</template>

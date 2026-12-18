<script setup lang="ts">
const route = useRoute()
const menuOpen = ref(false)
const scrolled = ref(false)
const navRoot = ref<HTMLElement>()
const { dark, toggle } = usePublicTheme()

const leftLinks = [
  { label: 'Vehicles', to: '/vehicles' },
  { label: 'Book a visit', to: '/appointments/request' },
  { label: 'Finance', to: '/finance' },
]
const rightLinks = [
  { label: 'Track vehicle', to: '/track-import' },
  { label: 'Contact', to: '/contact' },
]
const mobileLinks = [{ label: 'Home', to: '/' }, ...leftLinks, ...rightLinks, { label: 'About', to: '/about' }]

function isActive(to: string) {
  return to === '/' ? route.path === '/' : route.path === to || route.path.startsWith(`${to}/`)
}

// Shrink the bar after the first screenful and fill the red rev line with scroll progress.
let frame = 0
function onScroll() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    const max = document.documentElement.scrollHeight - window.innerHeight
    scrolled.value = window.scrollY > 40
    navRoot.value?.style.setProperty('--ssp-progress', String(max > 0 ? Math.min(1, window.scrollY / max) : 0))
  })
}
onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  cancelAnimationFrame(frame)
})

watch(() => route.fullPath, () => {
  menuOpen.value = false
  nextTick(onScroll)
})
</script>

<template>
  <div ref="navRoot" class="sticky top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-4">
    <div class="relative mx-auto max-w-[1200px] overflow-hidden rounded-[28px] border border-ssp-line bg-white/92 shadow-[0_10px_30px_rgba(18,20,23,0.10)] backdrop-blur-md lg:rounded-full">
      <div class="ssp-nav-pad flex items-center justify-between gap-4 pr-2 pl-5 lg:pl-7" :class="scrolled ? 'py-1' : 'py-2'">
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
          <img src="/brand/ssp-logo-cutout.webp" srcset="/brand/ssp-logo-cutout.webp 1x, /brand/ssp-logo-cutout@2x.webp 2x" alt="SSP Motor Trading" width="200" height="85" fetchpriority="high" class="ssp-nav-logo w-auto" :class="scrolled ? 'h-9 sm:h-10' : 'h-11 sm:h-14'">
        </NuxtLink>

        <div class="flex flex-1 items-center justify-end gap-3 lg:gap-7">
          <NuxtLink
            v-for="link in rightLinks"
            :key="link.to"
            :to="link.to"
            :aria-current="isActive(link.to) ? 'page' : undefined"
            class="hidden py-2.5 text-[15px] font-medium transition-colors hover:text-ssp-red lg:inline"
            :class="isActive(link.to) ? 'shadow-[inset_0_-2px_0_#d4192c]' : ''">
            {{ link.label }}
          </NuxtLink>
          <NuxtLink to="/import-request" class="hidden min-h-11 items-center rounded-full bg-ssp-red px-5 font-semibold text-white transition-colors hover:bg-[#b5121f] lg:inline-flex">
            Request a quote
          </NuxtLink>

          <button
            type="button"
            class="ssp-engine relative inline-flex size-11 shrink-0 flex-col items-center justify-center rounded-full border-2 border-[#3a3f46] bg-[#16181b] text-[7px] leading-[1.05] font-bold tracking-wide text-white"
            :aria-pressed="dark"
            :aria-label="dark ? 'Engine stop: switch to light mode' : 'Engine start: switch to dark mode'"
            :title="dark ? 'Light mode' : 'Dark mode'"
            @click="toggle">
            <span aria-hidden="true">ENGINE</span>
            <span aria-hidden="true">{{ dark ? 'STOP' : 'START' }}</span>
            <span aria-hidden="true" class="ssp-engine-dot mt-0.5 size-1.5 rounded-full bg-[#6b7079]" />
          </button>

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
      </div>

      <nav v-if="menuOpen" id="public-mobile-menu" aria-label="Main" class="ssp-shutter flex flex-col gap-1 bg-[#121417] px-4 pt-3 pb-5 text-white lg:hidden">
        <NuxtLink
          v-for="link in mobileLinks"
          :key="link.to"
          :to="link.to"
          :aria-current="isActive(link.to) ? 'page' : undefined"
          class="rounded-2xl px-3 py-3 text-lg font-semibold"
          :class="isActive(link.to) ? 'bg-white/10 text-[#ff8a95]' : 'hover:bg-white/5'">
          {{ link.label }}
        </NuxtLink>
        <NuxtLink to="/import-request" class="mt-2 inline-flex min-h-12 items-center justify-center rounded-full bg-ssp-red font-semibold text-white">
          Request a quote
        </NuxtLink>
      </nav>

      <div aria-hidden="true" class="ssp-rev-line pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-ssp-red" />
    </div>
  </div>
</template>

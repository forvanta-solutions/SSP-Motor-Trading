<script setup lang="ts">
// Opening screen: a rev gauge runs to 100, then the black screen lifts away. Once per browser session.
// The lift itself is pure CSS, so the page is never left covered if JavaScript fails.
const seen = useCookie<string | null>('ssp-intro-seen', { sameSite: 'lax', path: '/' })
const show = ref(!seen.value)
const count = ref(0)

onMounted(() => {
  if (!show.value) return
  seen.value = '1'
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce) {
    show.value = false
    return
  }
  const start = performance.now()
  const tick = (now: number) => {
    count.value = Math.min(100, Math.round(((now - start) / 1300) * 100))
    if (count.value < 100) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  window.setTimeout(() => { show.value = false }, 2300)
})
</script>

<template>
  <div v-if="show" class="ssp-intro" aria-hidden="true">
    <img src="/brand/ssp-logo.webp" srcset="/brand/ssp-logo.webp 1x, /brand/ssp-logo@2x.webp 2x" alt="" width="200" height="85" class="h-16 w-auto">
    <svg viewBox="0 0 240 132" class="ssp-intro-gauge">
      <path d="M20 120 A100 100 0 0 1 220 120" fill="none" stroke="#2a2e33" stroke-width="12" stroke-linecap="round" />
      <path class="ssp-intro-arc" d="M20 120 A100 100 0 0 1 220 120" fill="none" stroke="#d4192c" stroke-width="12" stroke-linecap="round" pathLength="100" />
      <g class="ssp-intro-needle"><line x1="120" y1="120" x2="120" y2="38" stroke="#fff" stroke-width="3.5" stroke-linecap="round" /></g>
      <circle cx="120" cy="120" r="7" fill="#fff" />
    </svg>
    <p class="font-display text-5xl font-extrabold tracking-tight text-white tabular-nums">{{ String(count).padStart(3, '0') }}</p>
    <p class="text-sm text-[#9ca1a8]">Starting the engine</p>
  </div>
</template>

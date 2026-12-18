<script setup lang="ts">
// Link previews on WhatsApp, Facebook and Google use the SSP logo.
useSeoMeta({
  ogSiteName: 'SSP Motor Trading',
  ogType: 'website',
  ogImage: `${useRequestURL().origin}/brand/og-image.jpg`,
  twitterCard: 'summary_large_image',
})
</script>

<template>
  <div class="bg-white font-public text-ssp-ink">
    <PublicIntro />
    <NuxtLoadingIndicator color="#d4192c" :height="3" />
    <!-- ssp-public-scale shrinks the desktop site so 100% browser zoom looks right; see public-intro.css. -->
    <div class="ssp-public-scale min-h-screen">
      <a
        href="#main-content"
        class="sr-only rounded bg-white px-4 py-2 text-ssp-ink focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[60]">
        Skip to content
      </a>
      <PublicFloatingNav />

      <main id="main-content">
        <slot />
      </main>

      <PublicSiteFooter />
    </div>
  </div>
</template>

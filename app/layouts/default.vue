<template>
  <div class="ssp-app min-h-screen bg-ssp-paper">
    <header class="bg-black">
      <UContainer class="flex min-h-20 items-center">
        <NuxtLink to="/" aria-label="SSP Motor Trading home">
          <img src="/brand/ssp-logo.webp" srcset="/brand/ssp-logo.webp 1x, /brand/ssp-logo@2x.webp 2x" alt="SSP Motor Trading" width="130" height="62" class="h-12 w-auto">
        </NuxtLink>
      </UContainer>
    </header>

    <main>
      <UContainer class="py-8 sm:py-12">
        <slot />
      </UContainer>
    </main>
  </div>
</template>

<template>
  <div class="min-h-screen bg-[#f6f5f1] text-[#202522]">
    <a
      href="#main-content"
      class="sr-only rounded bg-white px-4 py-2 text-[#202522] focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50">
      Skip to content
    </a>
    <header class="border-b border-[#d9dbd5] bg-[#f6f5f1]">
      <UContainer class="flex min-h-20 flex-wrap items-center justify-between gap-4 py-4">
        <NuxtLink to="/" class="text-lg font-semibold tracking-[0.12em] uppercase" aria-label="SSP Motor Trading home">
          SSP <span class="font-normal">Motor Trading</span>
        </NuxtLink>
        <nav aria-label="Public navigation" class="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium">
          <NuxtLink to="/vehicles" class="hover:underline hover:underline-offset-4">Vehicles</NuxtLink>
          <NuxtLink to="/enquire" class="hover:underline hover:underline-offset-4">Enquire</NuxtLink>
          <NuxtLink to="/appointments/request" class="hover:underline hover:underline-offset-4">Plan a visit</NuxtLink>
          <NuxtLink to="/import-request" class="hover:underline hover:underline-offset-4">Request an import</NuxtLink>
          <NuxtLink to="/track-import" class="hover:underline hover:underline-offset-4">Track an import</NuxtLink>
          <NuxtLink to="/finance" class="hover:underline hover:underline-offset-4">Finance</NuxtLink>
          <NuxtLink to="/faq" class="hover:underline hover:underline-offset-4">FAQ</NuxtLink>
          <NuxtLink to="/contact" class="hover:underline hover:underline-offset-4">Contact</NuxtLink>
          <a href="/#services" class="hover:underline hover:underline-offset-4">What we do</a>
          <a href="/#approach" class="hover:underline hover:underline-offset-4">Our approach</a>
          <NuxtLink to="/sign-in" class="rounded-full border border-[#202522] px-4 py-2 hover:bg-[#e7e8e2]">
            Team sign in
          </NuxtLink>
        </nav>
      </UContainer>
    </header>

    <main id="main-content">
      <slot />
    </main>

    <footer class="border-t border-[#d9dbd5] bg-[#eef0e9]">
      <UContainer class="flex flex-wrap items-center justify-between gap-3 py-8 text-sm">
        <p class="font-semibold tracking-[0.1em] uppercase">SSP Motor Trading</p>
        <p>SSP Motor Trading (Pvt) Ltd · Sri Lanka</p>
      </UContainer>
    </footer>
  </div>
</template>

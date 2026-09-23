<template>
  <div class="min-h-screen bg-default">
    <header class="border-b border-default">
      <UContainer class="flex min-h-16 items-center">
        <NuxtLink to="/" class="font-semibold text-highlighted">
          SSP Motor Trading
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

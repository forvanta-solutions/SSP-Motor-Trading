<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Register customer', robots: 'noindex, nofollow' })
</script>

<template>
  <main class="mx-auto max-w-xl px-4 py-10">
    <UCard>
      <template #header>
        <h1 class="text-xl font-semibold">Register customer</h1>
      </template>
      <CustomerRegistrationForm />
    </UCard>
  </main>
</template>

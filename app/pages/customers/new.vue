<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Register customer', robots: 'noindex, nofollow' })
</script>

<template>
  <main class="v1-page workspace-page">
    <NuxtLink to="/customers" class="workspace-back">← Back to customer directory</NuxtLink>
    <section class="reservation-form vehicle-register-form">
      <div class="reservation-form-heading"><div><p class="eyebrow">CUSTOMER DIRECTORY</p><h1>New customer</h1></div></div>
      <CustomerRegistrationForm />
    </section>
  </main>
</template>

<script setup lang="ts">
import '~/assets/css/v1-staff.css'
import '~/assets/css/v1-staff-additions.css'

defineProps<{ title: string, description?: string }>()
</script>

<template>
  <div class="v1-staff staff-login-page">
    <main class="auth-card">
      <NuxtLink to="/" class="brand-logo-link login-logo" aria-label="SSP Motor Trading home">
        <img src="/brand/ssp-logo.webp" srcset="/brand/ssp-logo.webp 1x, /brand/ssp-logo@2x.webp 2x" alt="SSP Motor Trading" width="150" height="71">
      </NuxtLink>
      <p class="eyebrow">SSP · Staff portal</p>
      <h1>{{ title }}</h1>
      <p v-if="description" class="description">{{ description }}</p>
      <slot />
      <div class="login-links">
        <slot name="links">
          <NuxtLink class="back-link" to="/sign-in">← Back to sign in</NuxtLink>
        </slot>
      </div>
    </main>
  </div>
</template>

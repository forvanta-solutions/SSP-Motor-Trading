<script setup lang="ts">
definePageMeta({ layout: false })
useSeoMeta({ title: 'Reset your password', robots: 'noindex, nofollow' })
</script>

<template>
  <PasswordLinkForm
    title="Reset your password"
    endpoint="/api/auth/reset-password"
    waiting-message="Checking your reset link…"
    missing-link-message="Open the password reset link provided to you."
    success-message="Your password has been changed. Sign in again with your new password."
    failure-message="Password reset failed. Check the link or request a new one."
    submit-label="Reset password"
  >
    <template #links>
      <NuxtLink class="back-link" to="/forgot-password">Request a new reset link</NuxtLink>
      <NuxtLink class="back-link" to="/sign-in">← Back to sign in</NuxtLink>
    </template>
  </PasswordLinkForm>
</template>

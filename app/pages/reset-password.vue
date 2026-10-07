<script setup lang="ts">
useSeoMeta({ title: 'Reset your password', robots: 'noindex, nofollow' })
</script>

<template>
  <div>
    <PasswordLinkForm
      title="Reset your password"
      endpoint="/api/auth/reset-password"
      waiting-message="Checking your reset link…"
      missing-link-message="Open the password reset link provided to you."
      success-message="Your password has been changed. Sign in again with your new password."
      failure-message="Password reset failed. Check the link or request a new one."
      submit-label="Reset password"
    />
    <p class="mt-4 text-center text-sm">
      <NuxtLink to="/forgot-password" class="text-primary underline">Request a new reset link</NuxtLink>
    </p>
  </div>
</template>

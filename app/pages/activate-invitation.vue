<script setup lang="ts">
definePageMeta({ layout: false })
useSeoMeta({ title: 'Activate your account', robots: 'noindex, nofollow' })
</script>

<template>
  <PasswordLinkForm
    title="Activate your account"
    endpoint="/api/auth/activate-invitation"
    waiting-message="Checking your invitation…"
    missing-link-message="Open the activation link provided by your Admin."
    success-message="Your account is activated. You can now sign in."
    failure-message="Activation failed. Check your invitation or ask your Admin for a new link."
    submit-label="Activate account"
  />
</template>

<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'My profile', robots: 'noindex, nofollow' })

const { data: profile, status } = await useFetch('/api/auth/profile', {
  key: 'own-account-profile',
  server: false,
})
</script>

<template>
  <main class="mx-auto max-w-lg px-4 py-10">
    <UCard>
      <template #header>
        <h1 class="text-xl font-semibold">My profile</h1>
      </template>
      <p v-if="status === 'pending' || status === 'idle'" role="status">Loading profile…</p>
      <dl v-else-if="profile" class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 break-words">
        <dt>Name</dt>
        <dd class="min-w-0">{{ profile.name }}</dd>
        <dt>Username</dt>
        <dd class="min-w-0">{{ profile.username }}</dd>
        <dt>Email</dt>
        <dd class="min-w-0">{{ profile.email }}</dd>
        <dt>Phone</dt>
        <dd class="min-w-0">{{ profile.phone }}</dd>
        <dt>Role</dt>
        <dd class="capitalize">{{ profile.role }}</dd>
      </dl>
      <div v-else class="space-y-4">
        <p role="alert">Profile unavailable. Sign in to try again.</p>
        <UButton to="/sign-in">Sign in</UButton>
      </div>
    </UCard>
  </main>
</template>

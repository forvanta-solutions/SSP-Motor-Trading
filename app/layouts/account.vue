<script setup lang="ts">
const { data: session } = await useFetch('/api/auth/session', {
  key: 'account-layout-session',
  server: false,
})
const canSeeNotifications = computed(() => ['ceo', 'manager', 'staff'].includes(session.value?.role ?? ''))
const { data: unread, execute: loadUnread, refresh: refreshUnread } = await useFetch<{ unread: number }>('/api/notifications/unread', {
  key: 'notification-unread-count', server: false, immediate: false,
})
watch(canSeeNotifications, (allowed) => { if (allowed) void loadUnread() }, { immediate: true })
let unreadTimer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  unreadTimer = setInterval(() => {
    if (canSeeNotifications.value && document.visibilityState === 'visible') void refreshUnread()
  }, 60_000)
})
onUnmounted(() => { if (unreadTimer) clearInterval(unreadTimer) })
const signingOut = ref(false)
const signOutError = ref('')

async function signOut() {
  if (signingOut.value) {
    return
  }

  signingOut.value = true
  signOutError.value = ''
  try {
    await $fetch('/api/auth/logout', { method: 'POST' })
    clearNuxtState('account-access-session')
    clearNuxtData(['account-layout-session', 'notification-unread-count', 'admin-account-list', 'own-account-profile', 'vehicle-registration-branches', 'operational-vehicle-list', 'operational-vehicle-details', 'internal-customer-details', 'internal-enquiry-inbox', 'internal-enquiry-details', 'internal-import-advances', 'internal-sale-list'])
    await navigateTo('/sign-in', { replace: true })
  } catch {
    signOutError.value = 'Sign-out failed. Try again.'
  } finally {
    signingOut.value = false
  }
}
</script>

<template>
  <div class="ssp-app min-h-screen bg-ssp-paper lg:flex">
    <CeoNavigation
      v-if="session?.role === 'ceo'"
      :unread="unread?.unread"
      :signing-out="signingOut"
      @sign-out="signOut"
    />
    <AccountRoleNavigation
      v-else-if="session"
      :role="session.role"
      :unread="unread?.unread"
      :signing-out="signingOut"
      @sign-out="signOut"
    />
    <div class="min-w-0 flex-1">
      <UContainer v-if="signOutError" class="pt-4">
        <p role="alert">{{ signOutError }}</p>
      </UContainer>
      <slot />
    </div>
  </div>
</template>
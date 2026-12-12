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
  <div class="min-h-screen bg-default">
    <header class="border-b border-default">
      <UContainer class="flex min-h-16 flex-wrap items-center justify-between gap-3 py-3">
        <NuxtLink to="/" class="font-semibold text-highlighted">SSP Motor Trading</NuxtLink>
        <nav v-if="session" aria-label="Account navigation" class="flex flex-wrap items-center gap-3">
          <UButton to="/account/profile" color="neutral" variant="ghost">My profile</UButton>
          <UButton v-if="canSeeNotifications" to="/notifications" color="neutral" variant="ghost">
            Notifications <span v-if="unread?.unread" class="ml-1 rounded-full bg-primary px-2 py-0.5 text-xs text-inverted">{{ unread.unread }}</span>
          </UButton>
          <UButton v-if="session.role === 'admin'" to="/dashboard/admin" color="neutral" variant="ghost">
            Dashboard
          </UButton>
          <UButton v-if="session.role === 'ceo'" to="/dashboard/ceo" color="neutral" variant="ghost">
            Dashboard
          </UButton>
          <UButton v-if="session.role === 'manager'" to="/dashboard/manager" color="neutral" variant="ghost">
            Dashboard
          </UButton>
          <UButton v-if="session.role === 'staff'" to="/dashboard/staff" color="neutral" variant="ghost">
            Dashboard
          </UButton>
          <UButton v-if="session.role === 'representative'" to="/dashboard/representative" color="neutral" variant="ghost">
            Dashboard
          </UButton>
          <UButton v-if="['ceo', 'manager', 'staff'].includes(session.role)" to="/reservations" color="neutral" variant="ghost">
            Reservations
          </UButton>
          <UButton v-if="['ceo', 'manager', 'staff'].includes(session.role)" to="/quotations" color="neutral" variant="ghost">
            Quotations
          </UButton>
          <UButton v-if="['ceo', 'manager'].includes(session.role)" to="/sales" color="neutral" variant="ghost">
            Sales
          </UButton>
          <UButton v-if="session.role === 'ceo'" to="/commissions/policies" color="neutral" variant="ghost">
            Commission policies
          </UButton>
          <UButton v-if="session.role === 'ceo'" to="/cms/home-hero" color="neutral" variant="ghost">
            Home hero
          </UButton>
          <UButton v-if="session.role === 'ceo'" to="/cms/home-approach" color="neutral" variant="ghost">
            Home approach
          </UButton>
          <UButton v-if="session.role === 'ceo'" to="/cms/legal/privacy" color="neutral" variant="ghost">
            Privacy content
          </UButton>
          <UButton v-if="session.role === 'ceo'" to="/cms/legal/terms" color="neutral" variant="ghost">
            Terms content
          </UButton>
          <UButton v-if="session.role === 'representative'" to="/commissions/mine" color="neutral" variant="ghost">
            My commissions
          </UButton>
          <UButton
            v-if="['ceo', 'manager', 'representative'].includes(session.role)"
            to="/commissions/leaderboard" color="neutral" variant="ghost">
            Leaderboard
          </UButton>
          <UButton v-if="['ceo', 'manager', 'staff'].includes(session.role)" to="/handovers" color="neutral" variant="ghost">
            Handovers
          </UButton>
          <UButton v-if="['ceo', 'staff'].includes(session.role)" to="/imports" color="neutral" variant="ghost">
            Imports
          </UButton>
          <UButton v-if="['ceo', 'manager'].includes(session.role)" to="/imports/advances" color="neutral" variant="ghost">
            Import payments
          </UButton>
          <UButton v-if="['ceo', 'manager', 'staff'].includes(session.role)" to="/enquiries" color="neutral" variant="ghost">
            Enquiry inbox
          </UButton>
          <UButton
            v-if="['ceo', 'manager', 'staff'].includes(session.role)"
            to="/customers"
            color="neutral"
            variant="ghost"
          >
            Find customer
          </UButton>
          <UButton
            v-if="['ceo', 'manager', 'staff'].includes(session.role)"
            to="/customers/new"
            color="neutral"
            variant="ghost"
          >
            Register customer
          </UButton>
          <UButton
            v-if="['ceo', 'manager', 'staff'].includes(session.role)"
            to="/inventory/vehicles"
            color="neutral"
            variant="ghost"
          >
            Vehicle inventory
          </UButton>
          <UButton
            v-if="session.role === 'ceo' || session.role === 'staff'"
            to="/inventory/vehicles/new"
            color="neutral"
            variant="ghost"
          >
            Register vehicle
          </UButton>
          <UButton v-if="session.role === 'admin'" to="/account/accounts" color="neutral" variant="ghost">Manage accounts</UButton>
          <UButton v-if="session.role === 'admin'" to="/account/email-delivery" color="neutral" variant="ghost">Email delivery</UButton>
          <UButton
            v-if="session.role === 'admin' || session.role === 'ceo'"
            to="/account/recovery-codes"
            color="neutral"
            variant="ghost"
          >
            Recovery codes
          </UButton>
          <UButton color="neutral" variant="outline" :loading="signingOut" @click="signOut">Sign out</UButton>
        </nav>
      </UContainer>
    </header>
    <UContainer v-if="signOutError" class="pt-4">
      <p role="alert">{{ signOutError }}</p>
    </UContainer>
    <slot />
  </div>
</template>

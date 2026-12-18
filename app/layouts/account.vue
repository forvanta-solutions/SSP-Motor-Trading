<script setup lang="ts">
import '~/assets/css/v1-staff.css'
import '~/assets/css/v1-staff-additions.css'

type MenuItem = { label: string, to: string }

const route = useRoute()
const { data: session } = await useFetch('/api/auth/session', {
  key: 'account-layout-session',
  server: false,
})
const { data: profile } = await useFetch('/api/auth/profile', {
  key: 'own-account-profile',
  server: false,
})
const role = computed(() => session.value?.role ?? '')
const canSeeNotifications = computed(() => ['ceo', 'manager', 'staff'].includes(role.value))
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

const roleNames: Record<string, string> = { admin: 'Admin', ceo: 'CEO', manager: 'MD/Manager', staff: 'Staff', representative: 'Representative' }
const dashboardTitles: Record<string, string> = { admin: 'Account overview', ceo: 'CEO overview', manager: 'MD dashboard', staff: 'Staff dashboard', representative: 'Representative dashboard' }
const menus: Record<string, MenuItem[]> = {
  admin: [
    { label: 'Dashboard', to: '/dashboard/admin' },
    { label: 'Users', to: '/account/accounts' },
    { label: 'Email delivery', to: '/account/email-delivery' },
    { label: 'Recovery codes', to: '/account/recovery-codes' },
  ],
  ceo: [
    { label: 'Overview', to: '/dashboard/ceo' },
    { label: 'Sales', to: '/sales' },
    { label: 'Payments', to: '/payments' },
    { label: 'Handovers', to: '/handovers' },
    { label: 'Commission policy', to: '/commissions/policies' },
    { label: 'Quotations', to: '/quotations' },
    { label: 'Imports', to: '/imports' },
    { label: 'BL approvals', to: '/imports/bill-of-lading' },
    { label: 'Inventory', to: '/inventory/vehicles' },
    { label: 'Reservations', to: '/reservations' },
    { label: 'Representatives', to: '/representatives' },
    { label: 'Enquiries', to: '/enquiries' },
    { label: 'Customers', to: '/customers' },
    { label: 'Leaderboard', to: '/commissions/leaderboard' },
    { label: 'Commission payouts', to: '/commissions/payouts' },
    { label: 'Activity log', to: '/activity' },
  ],
  manager: [
    { label: 'Dashboard', to: '/dashboard/manager' },
    { label: 'Sales', to: '/sales' },
    { label: 'Payments', to: '/payments' },
    { label: 'Handovers', to: '/handovers' },
    { label: 'Quotations', to: '/quotations' },
    { label: 'Inventory', to: '/inventory/vehicles' },
    { label: 'Reservations', to: '/reservations' },
    { label: 'Representatives', to: '/representatives' },
    { label: 'Enquiries', to: '/enquiries' },
    { label: 'Customers', to: '/customers' },
    { label: 'Leaderboard', to: '/commissions/leaderboard' },
    { label: 'Commission payouts', to: '/commissions/payouts' },
  ],
  staff: [
    { label: 'Dashboard', to: '/dashboard/staff' },
    { label: 'Inventory', to: '/inventory/vehicles' },
    { label: 'Reservations', to: '/reservations' },
    { label: 'Handovers', to: '/handovers' },
    { label: 'Imports', to: '/imports' },
    { label: 'Quotations', to: '/quotations' },
    { label: 'Enquiries', to: '/enquiries' },
    { label: 'Customers', to: '/customers' },
    { label: 'Sales summary', to: '/sales/summary' },
  ],
  representative: [
    { label: 'Dashboard', to: '/dashboard/representative' },
    { label: 'My sales', to: '/sales/mine' },
    { label: 'My commissions', to: '/commissions/mine' },
    { label: 'Leaderboard', to: '/commissions/leaderboard' },
  ],
}
const pageTitles: [string, string][] = [
  ['/account/accounts', 'Users'], ['/account/email-delivery', 'Email delivery'], ['/account/recovery-codes', 'Recovery codes'],
  ['/account/invite', 'Invite an account'], ['/account/profile', 'My profile'], ['/notifications', 'Notifications'],
  ['/commissions/policies', 'Commission policy'], ['/commissions/leaderboard', 'Leaderboard'], ['/commissions/mine', 'My commissions'], ['/commissions/payouts', 'Commission payouts'],
  ['/sales/summary', 'Sales summary'], ['/sales/mine', 'My sales'], ['/sales', 'Sales directory'], ['/payments', 'Payments'], ['/representatives', 'Representatives'], ['/activity', 'Activity log'], ['/quotations', 'Quotations'], ['/imports/bill-of-lading', 'Bill of Lading approvals'], ['/imports', 'Imports'], ['/handovers', 'Handovers'],
  ['/inventory/vehicles/new', 'Register vehicle'], ['/inventory/vehicles', 'Vehicle inventory'], ['/reservations', 'Reservations'], ['/enquiries', 'Enquiries inbox'], ['/customers', 'Customers'],
]

// Same label-to-icon rules as the v1 staff shell.
function navIcon(label: string) {
  const value = label.toLowerCase()
  if (value.includes('dashboard') || value === 'overview') return 'M3 10.5 12 3l9 7.5M5.5 9.5V21h13V9.5M9 21v-7h6v7'
  if (value.includes('sales') || value.includes('leaderboard')) return 'M4 19V5m0 14h16M7 15l4-4 3 2 5-6M16 7h3v3'
  if (value.includes('payment') || value.includes('commission')) return 'M4 6h16v13H4zM4 10h16M7 15h4'
  if (value.includes('handover')) return 'M7 3h10v18H7zM9 7h6M9 11h6M9 15h4'
  if (value.includes('inventory')) return 'M3 13l2-6h14l2 6v6h-3v-3H6v3H3zM5 13h14M7 16h.01M17 16h.01'
  if (value.includes('reservation') || value.includes('quotation') || value.includes('request')) return 'M5 4h14v17H5zM8 2v4M16 2v4M5 9h14M8 13h3M8 17h7'
  if (value.includes('import') || value.includes('bl ')) return 'M3 7h11v11H3zM14 11h4l3 3v4h-7zM7 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z'
  if (value.includes('representative') || value.includes('oversight')) return 'M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM16 3.5a4 4 0 0 1 0 7.5M17 14.5a4 4 0 0 1 4 4V20'
  if (value.includes('enquir')) return 'M4 4h16v13H9l-5 4zM8 9h8M8 13h5'
  if (value.includes('customer') || value.includes('user')) return 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21v-1a8 8 0 0 1 16 0v1z'
  if (value.includes('notification')) return 'M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4'
  if (value.includes('activity')) return 'M3 12h4l3-8 4 16 3-8h4'
  return 'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5'
}

const roleName = computed(() => roleNames[role.value] ?? role.value)
const menu = computed<MenuItem[]>(() => [
  ...(menus[role.value] ?? []),
  ...(canSeeNotifications.value ? [{ label: 'Notifications', to: '/notifications' }] : []),
])
const dashboard = computed(() => menus[role.value]?.[0]?.to ?? '/account/profile')
const displayName = computed(() => profile.value?.name || profile.value?.username || roleName.value)
const pageTitle = computed(() => {
  if (route.path.startsWith('/dashboard/')) return dashboardTitles[role.value] ?? 'Dashboard'
  const match = pageTitles.find(([prefix]) => route.path === prefix || route.path.startsWith(`${prefix}/`))
  return match?.[1] ?? 'Workspace'
})
function isCurrent(to: string) {
  const matches = menu.value
    .filter(item => route.path === item.to || route.path.startsWith(`${item.to}/`))
    .sort((first, second) => second.to.length - first.to.length)
  return matches[0]?.to === to
}
const unreadCount = computed(() => unread.value?.unread ?? 0)

const mobileMenuOpen = ref(false)
watch(() => route.fullPath, () => { mobileMenuOpen.value = false })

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
    signOutError.value = 'Sign out failed. Please try again.'
  } finally {
    signingOut.value = false
  }
}
</script>

<template>
  <div class="v1-staff">
  <div class="portal-layout staff-app-shell">
    <aside class="portal-sidebar staff-app-sidebar">
      <NuxtLink :to="dashboard" class="brand-logo-link portal-sidebar-logo" aria-label="SSP Motor Trading home">
        <img src="/brand/ssp-logo.webp" srcset="/brand/ssp-logo.webp 1x, /brand/ssp-logo@2x.webp 2x" alt="SSP Motor Trading" width="150" height="71">
      </NuxtLink>
      <span class="portal-sidebar-subtitle">{{ roleName }} WORKSPACE</span>
      <button type="button" class="staff-mobile-menu-toggle" :aria-expanded="mobileMenuOpen" aria-controls="staff-primary-nav" @click="mobileMenuOpen = !mobileMenuOpen">
        {{ mobileMenuOpen ? 'Close menu' : 'Menu' }}
      </button>
      <nav id="staff-primary-nav" :class="{ 'is-open': mobileMenuOpen }" :aria-label="`${roleName} navigation`">
        <NuxtLink
          v-for="item in menu"
          :key="item.to"
          :to="item.to"
          :class="{ 'is-current': isCurrent(item.to) }"
          :aria-current="isCurrent(item.to) ? 'page' : undefined"
        >
          <span class="staff-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path :d="navIcon(item.label)" /></svg></span>
          <span class="staff-nav-label">{{ item.label }}</span>
          <span class="staff-nav-chevron" aria-hidden="true">›</span>
        </NuxtLink>
      </nav>
      <NuxtLink to="/account/profile" class="sidebar-foot" aria-label="My profile">
        <span class="avatar">{{ displayName.slice(0, 1).toUpperCase() }}</span>
        <div><strong>{{ displayName }}</strong><small>{{ roleName }}</small></div>
      </NuxtLink>
    </aside>
    <div class="portal-main staff-app-main">
      <header class="portal-header staff-app-header" :class="{ 'has-notifications-hero': route.path === '/notifications' }">
        <div>
          <nav class="staff-breadcrumb" aria-label="Breadcrumb">
            <NuxtLink :to="dashboard">SSP Motor Trading</NuxtLink>
            <span aria-hidden="true">›</span>
            <span>{{ roleName }}</span>
            <span aria-hidden="true">›</span>
            <span aria-current="page">{{ pageTitle }}</span>
          </nav>
          <p v-if="route.path !== '/notifications'" class="staff-app-title">{{ pageTitle }}</p>
        </div>
        <div class="staff-app-user">
          <NuxtLink
            v-if="canSeeNotifications"
            class="staff-notification-bell"
            to="/notifications"
            :aria-label="unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'"
            :aria-current="route.path.startsWith('/notifications') ? 'page' : undefined"
          >
            <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
            <span v-if="unreadCount > 0" class="staff-notification-count" aria-hidden="true">{{ unreadCount > 99 ? '99+' : unreadCount }}</span>
          </NuxtLink>
          <span>{{ displayName }}</span>
          <span class="role-chip">{{ roleName }}</span>
          <button type="button" class="quiet-button" :disabled="signingOut" @click="signOut">{{ signingOut ? 'Signing out…' : 'Sign out' }}</button>
        </div>
      </header>
      <p v-if="signOutError" class="form-error" role="alert">{{ signOutError }}</p>
      <div class="staff-page-body">
        <slot />
      </div>
    </div>
  </div>
  </div>
</template>

<style>
/* The v1 shell used an h1 here; v2 pages carry their own h1, so the header title is a styled paragraph. */
.v1-staff .staff-app-header .staff-app-title { margin: .15rem 0 0; font-size: 1.2rem; font-weight: 700; letter-spacing: -.02em; line-height: normal; color: inherit; }
/* v1 had no Tailwind preflight, so the shell keeps the browser's normal line height. */
.v1-staff .staff-app-sidebar, .v1-staff .staff-app-header { line-height: normal; }
.v1-staff .sidebar-foot { color: inherit; text-decoration: none; }
</style>

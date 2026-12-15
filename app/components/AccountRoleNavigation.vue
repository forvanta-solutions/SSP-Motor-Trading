<script setup lang="ts">
const props = defineProps<{ role: string, unread?: number, signingOut: boolean }>()
const emit = defineEmits<{ signOut: [] }>()
const route = useRoute()
const mobileOpen = ref(false)
const collapsed = ref(false)
const desktop = ref(false)
let desktopQuery: MediaQueryList | undefined

type Link = { label: string, to: string }
type Group = { label: string, links: Link[] }

const groups = computed<Group[]>(() => {
  switch (props.role) {
    case 'admin':
      return [
        { label: 'Overview', links: [{ label: 'Technical dashboard', to: '/dashboard/admin' }] },
        { label: 'Accounts', links: [
          { label: 'Manage accounts', to: '/account/accounts' },
          { label: 'Email delivery', to: '/account/email-delivery' },
        ] },
      ]
    case 'manager':
      return [
        { label: 'Overview', links: [
          { label: 'Manager dashboard', to: '/dashboard/manager' },
          { label: 'Notifications', to: '/notifications' },
        ] },
        { label: 'Operations', links: [
          { label: 'Vehicle inventory', to: '/inventory/vehicles' },
          { label: 'Quotations', to: '/quotations' },
          { label: 'Sales', to: '/sales' },
          { label: 'Handovers', to: '/handovers' },
        ] },
        { label: 'Customers', links: [
          { label: 'Customers', to: '/customers' },
          { label: 'Enquiry inbox', to: '/enquiries' },
        ] },
        { label: 'Finance & commissions', links: [
          { label: 'Leaderboard', to: '/commissions/leaderboard' },
        ] },
      ]
    case 'staff':
      return [
        { label: 'Overview', links: [
          { label: 'Staff dashboard', to: '/dashboard/staff' },
          { label: 'Notifications', to: '/notifications' },
        ] },
        { label: 'Operations', links: [
          { label: 'Vehicle inventory', to: '/inventory/vehicles' },
          { label: 'Quotations', to: '/quotations' },
          { label: 'Imports', to: '/imports' },
          { label: 'Handovers', to: '/handovers' },
        ] },
        { label: 'Customers', links: [
          { label: 'Customers', to: '/customers' },
          { label: 'Enquiry inbox', to: '/enquiries' },
        ] },
      ]
    case 'representative':
      return [
        { label: 'Overview', links: [{ label: 'My dashboard', to: '/dashboard/representative' }] },
        { label: 'Commissions', links: [
          { label: 'My commissions', to: '/commissions/mine' },
          { label: 'Leaderboard', to: '/commissions/leaderboard' },
        ] },
      ]
    default:
      return []
  }
})

const dashboard = computed(() => groups.value[0]?.links[0]?.to ?? '/account/profile')
const hasNotifications = computed(() => props.role === 'manager' || props.role === 'staff')

function isActive(to: string) {
  const matches = groups.value.flatMap(group => group.links)
    .filter(link => route.path === link.to || route.path.startsWith(`${link.to}/`))
    .sort((first, second) => second.to.length - first.to.length)
  return matches[0]?.to === to
}

watch(() => route.fullPath, () => { mobileOpen.value = false })
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') mobileOpen.value = false
}
function updateDesktop(event: MediaQueryListEvent | MediaQueryList) {
  desktop.value = event.matches
}
onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  desktopQuery = window.matchMedia('(min-width: 1024px)')
  updateDesktop(desktopQuery)
  desktopQuery.addEventListener('change', updateDesktop)
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  desktopQuery?.removeEventListener('change', updateDesktop)
})
</script>

<template>
  <header class="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-default bg-default px-4 lg:hidden">
    <button type="button" class="rounded-lg border border-default px-3 py-2 text-sm" aria-controls="role-navigation" :aria-expanded="mobileOpen" aria-label="Open navigation" @click="mobileOpen = true">☰</button>
    <NuxtLink :to="dashboard" class="text-sm font-bold tracking-wide">SSP MOTOR TRADING</NuxtLink>
    <NuxtLink v-if="hasNotifications" to="/notifications" class="rounded-lg px-2 py-2 text-sm" :aria-label="unread ? `Notifications, ${unread} unread` : 'Notifications'">{{ unread ? `● ${unread}` : '○' }}</NuxtLink>
    <span v-else class="w-9" aria-hidden="true" />
  </header>
  <button v-if="mobileOpen" type="button" class="fixed inset-0 z-40 bg-black/40 lg:hidden" aria-label="Close navigation" @click="mobileOpen = false" />
  <aside
    id="role-navigation"
    class="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-default bg-default transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0"
    :class="[mobileOpen ? 'translate-x-0' : '-translate-x-full', collapsed ? 'lg:w-20' : 'lg:w-72']"
    :aria-label="`${role} navigation`"
    :inert="!desktop && !mobileOpen"
  >
    <div class="flex min-h-16 items-center justify-between gap-2 border-b border-default px-4">
      <NuxtLink :to="dashboard" class="min-w-0 font-bold tracking-wide" :class="collapsed ? 'lg:hidden' : ''">SSP MOTOR TRADING</NuxtLink>
      <button type="button" class="rounded-lg px-2 py-1 text-lg lg:hidden" aria-label="Close navigation" @click="mobileOpen = false">×</button>
      <button type="button" class="hidden rounded-lg border border-default px-2 py-1 text-sm lg:block" :aria-label="collapsed ? 'Expand navigation' : 'Collapse navigation'" @click="collapsed = !collapsed">{{ collapsed ? '›' : '‹' }}</button>
    </div>
    <nav class="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-5" :aria-label="`${role} pages`">
      <section v-for="group in groups" :key="group.label">
        <h2 class="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted" :class="collapsed ? 'lg:sr-only' : ''">{{ group.label }}</h2>
        <div class="space-y-1">
          <NuxtLink
            v-for="link in group.links"
            :key="link.to"
            :to="link.to"
            class="flex min-h-10 items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors hover:bg-elevated"
            :class="isActive(link.to) ? 'bg-primary/10 font-semibold text-primary' : 'text-highlighted'"
            :aria-current="isActive(link.to) ? 'page' : undefined"
            :aria-label="link.label"
            :title="collapsed ? link.label : undefined"
          >
            <span :class="collapsed ? 'lg:hidden' : ''">{{ link.label }}</span>
            <span v-if="collapsed" class="hidden lg:inline">{{ link.label.slice(0, 1) }}</span>
            <span v-if="link.to === '/notifications' && unread" class="rounded-full bg-primary px-2 py-0.5 text-xs text-inverted">{{ unread }}</span>
          </NuxtLink>
        </div>
      </section>
    </nav>
    <div class="space-y-1 border-t border-default p-3 text-sm">
      <NuxtLink to="/account/profile" class="block rounded-lg px-3 py-2 hover:bg-elevated" :title="collapsed ? 'My profile' : undefined" aria-label="My profile"><span :class="collapsed ? 'lg:hidden' : ''">My profile</span><span v-if="collapsed" class="hidden lg:inline">P</span></NuxtLink>
      <NuxtLink v-if="role === 'admin'" to="/account/recovery-codes" class="block rounded-lg px-3 py-2 hover:bg-elevated" :title="collapsed ? 'Recovery codes' : undefined" aria-label="Recovery codes"><span :class="collapsed ? 'lg:hidden' : ''">Recovery codes</span><span v-if="collapsed" class="hidden lg:inline">R</span></NuxtLink>
      <UButton color="neutral" variant="ghost" :loading="signingOut" class="w-full justify-start" :aria-label="collapsed ? 'Sign out' : undefined" @click="emit('signOut')"><span :class="collapsed ? 'lg:hidden' : ''">Sign out</span><span v-if="collapsed" class="hidden lg:inline">↪</span></UButton>
    </div>
  </aside>
</template>

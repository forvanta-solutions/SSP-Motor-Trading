<script setup lang="ts">
defineProps<{ unread?: number, signingOut: boolean }>()
const emit = defineEmits<{ signOut: [] }>()
const route = useRoute()
const mobileOpen = ref(false)
const collapsed = ref(false)

const groups = [
  { label: 'Overview', links: [
    { label: 'CEO Dashboard', to: '/dashboard/ceo' },
    { label: 'Notifications', to: '/notifications' },
  ] },
  { label: 'Operations', links: [
    { label: 'Vehicle inventory', to: '/inventory/vehicles' },
    { label: 'Quotations', to: '/quotations' },
    { label: 'Imports', to: '/imports' },
    { label: 'Sales', to: '/sales' },
    { label: 'Handovers', to: '/handovers' },
  ] },
  { label: 'Customers', links: [
    { label: 'Customers', to: '/customers' },
    { label: 'Enquiry inbox', to: '/enquiries' },
  ] },
  { label: 'Finance & commissions', links: [
    { label: 'Commission policies', to: '/commissions/policies' },
    { label: 'Leaderboard', to: '/commissions/leaderboard' },
  ] },
]

watch(() => route.fullPath, () => { mobileOpen.value = false })
function active(to: string) {
  const matches = groups.flatMap(group => group.links)
    .filter(link => route.path === link.to || route.path.startsWith(`${link.to}/`))
    .sort((first, second) => second.to.length - first.to.length)
  return matches[0]?.to === to
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') mobileOpen.value = false
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <header class="sticky top-0 z-30 flex h-16 items-center justify-between bg-black px-4 text-white lg:hidden">
    <button type="button" class="rounded-full border border-white/20 px-3 py-2 text-sm" aria-controls="ceo-navigation" :aria-expanded="mobileOpen" aria-label="Open navigation" @click="mobileOpen = true">☰</button>
    <NuxtLink to="/dashboard/ceo" class=""><img src="/brand/ssp-logo.webp" srcset="/brand/ssp-logo.webp 1x, /brand/ssp-logo@2x.webp 2x" alt="SSP Motor Trading" width="100" height="47" class="h-10 w-auto"></NuxtLink>
    <NuxtLink to="/notifications" class="rounded-lg px-2 py-2 text-sm" aria-label="Notifications">{{ unread ? `● ${unread}` : '○' }}</NuxtLink>
  </header>
  <button v-if="mobileOpen" type="button" class="fixed inset-0 z-40 bg-black/40 lg:hidden" aria-label="Close navigation" @click="mobileOpen = false" />
  <aside
    id="ceo-navigation"
    class="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-black text-[#c3c7cc] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0"
    :class="[mobileOpen ? 'translate-x-0' : '-translate-x-full', collapsed ? 'lg:w-20' : 'lg:w-72']"
    aria-label="CEO navigation"
  >
    <div class="flex min-h-20 items-center justify-between gap-2 border-b border-white/10 px-4">
      <NuxtLink to="/dashboard/ceo" class="min-w-0" :class="collapsed ? 'lg:hidden' : ''"><img src="/brand/ssp-logo.webp" srcset="/brand/ssp-logo.webp 1x, /brand/ssp-logo@2x.webp 2x" alt="SSP Motor Trading" width="150" height="71" class="h-12 w-auto"></NuxtLink>
      <button type="button" class="rounded-lg px-2 py-1 text-lg text-white lg:hidden" aria-label="Close navigation" @click="mobileOpen = false">×</button>
      <button type="button" class="hidden rounded-full border border-white/20 px-2.5 py-1 text-sm text-white lg:block" :aria-label="collapsed ? 'Expand navigation' : 'Collapse navigation'" @click="collapsed = !collapsed">{{ collapsed ? '›' : '‹' }}</button>
    </div>
    <nav class="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-5" aria-label="CEO pages">
      <section v-for="group in groups" :key="group.label">
        <h2 class="mb-2 px-3 text-xs font-semibold text-[#7d838b]" :class="collapsed ? 'lg:sr-only' : ''">{{ group.label }}</h2>
        <div class="space-y-1">
          <NuxtLink
            v-for="link in group.links" :key="link.to" :to="link.to"
            class="relative flex min-h-10 items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors hover:bg-white/8 hover:text-white"
            :class="active(link.to) ? 'bg-white/10 font-semibold text-white before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-primary' : ''"
            :aria-current="active(link.to) ? 'page' : undefined"
            :aria-label="link.label"
            :title="collapsed ? link.label : undefined"
          >
            <span :class="collapsed ? 'lg:hidden' : ''">{{ link.label }}</span>
            <span v-if="collapsed" class="hidden lg:inline">{{ link.label.slice(0, 1) }}</span>
            <span v-if="link.to === '/notifications' && unread" class="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-white">{{ unread }}</span>
          </NuxtLink>
        </div>
      </section>
    </nav>
    <div class="space-y-1 border-t border-white/10 p-3 text-sm">
      <NuxtLink to="/account/profile" class="block rounded-lg px-3 py-2 hover:bg-white/8 hover:text-white" :title="collapsed ? 'My profile' : undefined"><span :class="collapsed ? 'lg:hidden' : ''">My profile</span><span v-if="collapsed" class="hidden lg:inline">P</span></NuxtLink>
      <NuxtLink to="/account/recovery-codes" class="block rounded-lg px-3 py-2 hover:bg-white/8 hover:text-white" :title="collapsed ? 'Recovery codes' : undefined"><span :class="collapsed ? 'lg:hidden' : ''">Recovery codes</span><span v-if="collapsed" class="hidden lg:inline">R</span></NuxtLink>
      <UButton color="neutral" variant="ghost" :loading="signingOut" class="w-full justify-start rounded-lg text-[#c3c7cc] hover:bg-white/8 hover:text-white" @click="emit('signOut')"><span :class="collapsed ? 'lg:hidden' : ''">Sign out</span><span v-if="collapsed" class="hidden lg:inline">↪</span></UButton>
    </div>
  </aside>
</template>

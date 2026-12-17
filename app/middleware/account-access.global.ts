type AccountRole = 'admin' | 'ceo' | 'manager' | 'staff' | 'representative'

interface SessionSummary {
  role: AccountRole
  expiresAt: number
}

const recheckAfterMs = 60_000

declare module '#app' {
  interface PageMeta {
    /** Roles that may open the page. The server still enforces every API call. */
    roles?: AccountRole[]
  }
}

/**
 * Send signed-out visitors to sign-in, and other roles to their profile, before an account page renders.
 * This is a navigation convenience only; authorization stays on the server.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server || to.meta.layout !== 'account') return

  const cache = useState<{ session: SessionSummary | null, checkedAt: number }>('account-access-session', () => ({
    session: null,
    checkedAt: 0,
  }))

  const now = Date.now()
  if (!cache.value.session || now - cache.value.checkedAt > recheckAfterMs || cache.value.session.expiresAt <= now) {
    try {
      cache.value = { session: await $fetch<SessionSummary>('/api/auth/session'), checkedAt: now }
    } catch {
      cache.value = { session: null, checkedAt: now }
    }
  }

  const session = cache.value.session
  if (!session) {
    return navigateTo({ path: '/sign-in', query: { next: to.fullPath } }, { replace: true })
  }

  if (to.meta.roles && !to.meta.roles.includes(session.role) && to.path !== '/account/profile') {
    return navigateTo('/account/profile', { replace: true })
  }
})

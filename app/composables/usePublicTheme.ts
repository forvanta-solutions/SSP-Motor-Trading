/** Light/dark choice for the public site, kept in a cookie so the server renders the right one. */
export function usePublicTheme() {
  const cookie = useCookie<'light' | 'dark'>('ssp-theme', { default: () => 'light', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 365 })
  const dark = useState('ssp-theme-dark', () => cookie.value === 'dark')

  function apply(next: boolean) {
    dark.value = next
    cookie.value = next ? 'dark' : 'light'
  }

  function toggle() {
    const next = !dark.value
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
    if (!doc.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      apply(next)
      return
    }
    // The class on <html> must change inside the callback, so set it directly rather than wait for useHead.
    doc.startViewTransition(() => {
      document.documentElement.classList.toggle('ssp-dark', next)
      apply(next)
    })
  }

  return { dark, toggle }
}

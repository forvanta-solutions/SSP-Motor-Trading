export function getAuthEmailOrigin(appOrigin: string): URL {
  const origin = new URL(appOrigin)

  if (origin.protocol !== 'https:' || origin.username || origin.password
    || origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('Account email requires a configured HTTPS origin')
  }

  return origin
}

export function buildAuthEmailLink(
  origin: URL,
  path: '/activate-invitation' | '/reset-password',
  token: string,
) {
  if (!/^[0-9a-f]{64}$/.test(token)) {
    throw new Error('Account email token format is invalid')
  }

  const link = new URL(path, origin)
  link.hash = `token=${token}`

  return { href: link.href, htmlHref: link.href.replaceAll('&', '&amp;').replaceAll('"', '&quot;') }
}

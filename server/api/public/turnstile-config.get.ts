export default defineEventHandler((event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const env = event.context.cloudflare?.env as { TURNSTILE_SITE_KEY?: string } | undefined
  return { siteKey: env?.TURNSTILE_SITE_KEY || null }
})

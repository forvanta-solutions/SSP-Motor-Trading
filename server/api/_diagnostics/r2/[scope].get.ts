interface R2DiagnosticEnv {
  ENABLE_R2_SMOKE_CHECK?: string
  PUBLIC_FILES?: {
    get: (key: string) => Promise<{ text: () => Promise<string> } | null>
  }
}

export default defineEventHandler(async (event) => {
  const env = event.context.cloudflare?.env as R2DiagnosticEnv | undefined

  if (env?.ENABLE_R2_SMOKE_CHECK !== 'true'
    || getRouterParam(event, 'scope') !== 'public') {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  if (!env.PUBLIC_FILES) {
    throw createError({ statusCode: 503, statusMessage: 'Public R2 binding unavailable' })
  }

  const fixture = await env.PUBLIC_FILES.get('diagnostics/storage.txt')

  if (!fixture) {
    throw createError({ statusCode: 404, statusMessage: 'Fixture Not Found' })
  }

  setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  setResponseHeader(event, 'Cache-Control', 'no-store')

  return await fixture.text()
})

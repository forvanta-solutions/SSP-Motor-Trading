interface D1DiagnosticEnv {
  ENABLE_D1_SMOKE_CHECK?: string
  DB?: {
    prepare: (query: string) => {
      first: <T>() => Promise<T | null>
    }
  }
}

export default defineEventHandler(async (event) => {
  const env = event.context.cloudflare?.env as D1DiagnosticEnv | undefined

  if (env?.ENABLE_D1_SMOKE_CHECK !== 'true') {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  if (!env.DB) {
    throw createError({ statusCode: 503, statusMessage: 'D1 binding unavailable' })
  }

  const result = await env.DB.prepare('SELECT 1 AS ready').first<{ ready: number }>()

  return { ready: result?.ready === 1 }
})

import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { branches } from '../../../database/schema/branches'

interface D1WriteDiagnosticEnv {
  ENABLE_D1_SMOKE_CHECK?: string
  DB?: Parameters<typeof drizzle>[0]
}

export default defineEventHandler(async (event) => {
  const env = event.context.cloudflare?.env as D1WriteDiagnosticEnv | undefined

  if (env?.ENABLE_D1_SMOKE_CHECK !== 'true') {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  if (!env.DB) {
    throw createError({ statusCode: 503, statusMessage: 'D1 binding unavailable' })
  }

  const db = drizzle(env.DB)
  const id = crypto.randomUUID()
  const originalName = 'D1 diagnostic branch'

  const first = await db.insert(branches)
    .values({ id, name: originalName })
    .onConflictDoNothing({ target: branches.id })
    .returning({ id: branches.id })

  if (first.length !== 1) {
    throw createError({ statusCode: 500, statusMessage: 'Diagnostic insert failed' })
  }

  try {
    const retry = await db.insert(branches)
      .values({ id, name: 'Retry must not overwrite' })
      .onConflictDoNothing({ target: branches.id })
      .returning({ id: branches.id })

    const rows = await db.select({ name: branches.name })
      .from(branches)
      .where(eq(branches.id, id))

    if (retry.length !== 0 || rows.length !== 1 || rows[0]?.name !== originalName) {
      throw createError({ statusCode: 500, statusMessage: 'Duplicate insert guard failed' })
    }

    return { inserted: true, duplicateIgnored: true, originalPreserved: true }
  } finally {
    await db.delete(branches).where(eq(branches.id, id))
  }
})

import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { branches } from '../../../database/schema/branches'

interface D1BatchDiagnosticEnv {
  ENABLE_D1_SMOKE_CHECK?: string
  DB?: Parameters<typeof drizzle>[0]
}

export default defineEventHandler(async (event) => {
  const env = event.context.cloudflare?.env as D1BatchDiagnosticEnv | undefined

  if (env?.ENABLE_D1_SMOKE_CHECK !== 'true') {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  if (!env.DB) {
    throw createError({ statusCode: 503, statusMessage: 'D1 binding unavailable' })
  }

  const db = drizzle(env.DB)
  const id = crypto.randomUUID()

  try {
    await db.batch([
      db.insert(branches).values({ id, name: 'Batch rollback fixture' }),
      db.insert(branches).values({ id, name: 'Duplicate primary key' }),
    ])
  } catch {
    const rows = await db.select({ id: branches.id })
      .from(branches)
      .where(eq(branches.id, id))

    if (rows.length === 0) {
      return { rolledBack: true }
    }
  }

  await db.delete(branches).where(eq(branches.id, id))
  throw createError({ statusCode: 500, statusMessage: 'D1 batch rollback check failed' })
})

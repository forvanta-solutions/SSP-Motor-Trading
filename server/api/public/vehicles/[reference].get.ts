import { drizzle } from 'drizzle-orm/d1'
import { z } from 'zod'
import { readPublicVehicle } from '../../../services/public/catalogue-detail'

const referenceSchema = z.string().regex(/^VEH-\d{4}-\d{6}$/)

export default defineEventHandler(async (event) => {
  const reference = referenceSchema.safeParse(getRouterParam(event, 'reference'))
  if (!reference.success) throw createError({ statusCode: 404, statusMessage: 'Vehicle not found' })
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const env = event.context.cloudflare?.env as { DB?: Parameters<typeof drizzle>[0] } | undefined
  if (!env?.DB) throw createError({ statusCode: 503, statusMessage: 'Catalogue unavailable' })
  const vehicle = await readPublicVehicle(drizzle(env.DB), reference.data)
  if (!vehicle) throw createError({ statusCode: 404, statusMessage: 'Vehicle not found' })
  return vehicle
})

import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { vehicles } from '../../../../../database/schema/vehicles'
import { requireLocalRole } from '../../../../utils/local-role-guard'

interface AuctionSheetBucket {
  get: (key: string) => Promise<{ body: ReadableStream } | null>
}

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'vehicleId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid vehicle ID' })
  }

  const vehicle = await db.select({ key: vehicles.auctionSheetObjectKey }).from(vehicles)
    .where(eq(vehicles.id, id.data)).get()
  if (!vehicle?.key) {
    throw createError({ statusCode: 404, statusMessage: 'Auction sheet not found' })
  }

  const env = event.context.cloudflare?.env as { PRIVATE_FILES?: AuctionSheetBucket } | undefined
  if (!env?.PRIVATE_FILES) {
    throw createError({ statusCode: 503, statusMessage: 'Auction sheet storage unavailable' })
  }
  const sheet = await env.PRIVATE_FILES.get(vehicle.key)
  if (!sheet) {
    throw createError({ statusCode: 404, statusMessage: 'Auction sheet not found' })
  }

  setResponseHeader(event, 'Content-Type', 'application/pdf')
  setResponseHeader(event, 'Content-Disposition', 'attachment; filename="auction-sheet.pdf"')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  return sendStream(event, sheet.body)
})

import { asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { vehiclePhotos } from '../../../../../database/schema/vehicle-photos'
import { requireLocalRole } from '../../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'vehicleId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid vehicle ID' })
  }

  return db.select({ id: vehiclePhotos.id, position: vehiclePhotos.position }).from(vehiclePhotos)
    .where(eq(vehiclePhotos.vehicleId, id.data))
    .orderBy(asc(vehiclePhotos.position))
})

export default defineEventHandler(async (event) => {
  const db = getDB(event)

  await db.prepare('SELECT 1').first()

  return {
    status: 'ok',
    database: 'connected'
  }
})
import { mkdir, open, readFile, unlink } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { drizzle } from 'drizzle-orm/d1'
import ts from 'typescript'
import { getPlatformProxy } from 'wrangler'
import { z } from 'zod'
import { bootstrapAdmin } from '../server/services/auth/bootstrap-admin'

const inputSchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
  username: z.string().trim().regex(/^[a-zA-Z0-9._-]{3,64}$/),
  email: z.email().endsWith('@example.test'),
  phone: z.string().trim().min(1).max(32),
})

async function main() {
  const inputPath = process.argv[2]
  if (!inputPath || process.argv.length !== 3) throw new Error('Provide a synthetic Admin JSON file.')

  const configPath = resolve('wrangler.staging.jsonc')
  const parsed = ts.parseConfigFileTextToJson(configPath, await readFile(configPath, 'utf8'))
  if (parsed.error) throw new Error('Invalid staging config.')
  const config = parsed.config as {
    name?: string
    d1_databases?: Array<{ binding?: string, database_name?: string, database_id?: string, remote?: boolean }>
  }
  const database = config.d1_databases?.find(item => item.binding === 'DB')
  if (config.name !== 'ssp-motor-trading-staging'
    || database?.database_name !== 'ssp-db-staging'
    || database.database_id !== '36a54671-dbbb-46e2-b108-ca267704cfb0'
    || database.remote !== true) {
    throw new Error('Staging DB binding does not match the reviewed resource.')
  }

  const input = inputSchema.safeParse(JSON.parse(await readFile(inputPath, 'utf8')))
  if (!input.success) throw new Error('Use synthetic Admin data and an @example.test email.')

  const platform = await getPlatformProxy<{ DB: Parameters<typeof drizzle>[0] }>({
    configPath,
    remoteBindings: true,
    envFiles: [],
  })
  try {
    await mkdir('.wrangler', { recursive: true })
    const outputPath = `.wrangler/staging-admin-activation-${crypto.randomUUID()}.json`
    const output = await open(outputPath, 'wx', 0o600)
    let invitationIssued = false
    try {
      const result = await bootstrapAdmin(platform.env.DB, input.data)
      if (result) {
        await output.writeFile(JSON.stringify({ token: result.token }), 'utf8')
        invitationIssued = true
      }
    } finally {
      await output.close()
    }
    if (invitationIssued) console.info(`Staging activation token saved to ${outputPath}`)
    else {
      await unlink(outputPath)
      console.info('A staging Admin already exists. No invitation was issued.')
    }
  } finally {
    await platform.dispose()
  }
}

try {
  await main()
} catch (error) {
  const message = error instanceof Error ? error.message : 'Unknown error'
  console.error(`Staging Admin setup failed: ${message.replace(/(?:[0-9a-f]{64}|Bearer\s+\S+)/gi, '[redacted]')}`)
  process.exitCode = 1
}

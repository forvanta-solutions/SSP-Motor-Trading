import { mkdir, open, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { drizzle } from 'drizzle-orm/d1'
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

  if (!inputPath || process.argv.length !== 3) {
    throw new Error('Provide one path to a synthetic Admin JSON file.')
  }

  const input = inputSchema.safeParse(JSON.parse(await readFile(inputPath, 'utf8')))

  if (!input.success) {
    throw new Error('Invalid Admin input. Use a synthetic @example.test email.')
  }

  const platform = await getPlatformProxy<{ DB: Parameters<typeof drizzle>[0] }>({
    configPath: resolve('wrangler.local.jsonc'),
    remoteBindings: false,
    envFiles: [],
  })

  try {
    await mkdir('.wrangler', { recursive: true })
    const outputPath = `.wrangler/admin-activation-${crypto.randomUUID()}.json`
    const output = await open(outputPath, 'wx')

    try {
      const result = await bootstrapAdmin(platform.env.DB, input.data)

      if (!result) {
        console.info('An Admin already exists. No new invitation was issued.')
        return
      }

      await output.writeFile(JSON.stringify({ token: result.token }), 'utf8')
      console.info(`Activation token saved to ${outputPath}`)
    } finally {
      await output.close()
    }
  } finally {
    await platform.dispose()
  }
}

try {
  await main()
} catch {
  console.error('Local Admin setup failed. Check the input file and local D1 migrations.')
  process.exitCode = 1
}

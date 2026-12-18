import { resolve } from 'node:path'
import type { drizzle } from 'drizzle-orm/d1'
import { getPlatformProxy } from 'wrangler'
import { hashPassword } from '../server/services/auth/password'

/**
 * Local-only: create ready-to-use Manager, Staff and Representative accounts so the internal
 * system can be tried without the invitation and authenticator steps. Admin and CEO still use
 * the normal bootstrap and authenticator flow.
 *
 * Usage: npm run auth:seed-local-demo -- <password>
 * The password is never stored in Git. Accounts use synthetic @example.test addresses.
 */
const demoAccounts = [
  { username: 'demo.manager', name: 'Demo Manager', role: 'manager' },
  { username: 'demo.staff', name: 'Demo Staff', role: 'staff' },
  { username: 'demo.rep', name: 'Demo Representative', role: 'representative' },
] as const

async function main() {
  const password = process.argv[2]
  if (!password || process.argv.length !== 3 || password.length < 15) {
    throw new Error('Provide one password of at least 15 characters.')
  }

  const platform = await getPlatformProxy<{ DB: Parameters<typeof drizzle>[0] }>({
    configPath: resolve('wrangler.local.jsonc'),
    remoteBindings: false,
    envFiles: [],
  })

  try {
    const passwordHash = await hashPassword(password)
    const now = Date.now()
    for (const account of demoAccounts) {
      const result = await platform.env.DB.prepare(`
        INSERT INTO users (id, name, username, email, phone, role, password_hash, activated_at)
        SELECT ?, ?, ?, ?, ?, ?, ?, ?
        WHERE NOT EXISTS (SELECT 1 FROM users WHERE lower(username) = lower(?))
      `).bind(
        crypto.randomUUID(), account.name, account.username, `${account.username}@example.test`,
        '+94700000000', account.role, passwordHash, now, account.username,
      ).run()
      console.info(result.meta.changes === 1 ? `Created ${account.username} (${account.role})` : `${account.username} already exists; left unchanged`)
    }
  } finally {
    await platform.dispose()
  }
}

try {
  await main()
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Local demo account setup failed. Apply local D1 migrations first.')
  process.exitCode = 1
}

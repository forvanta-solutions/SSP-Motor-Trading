
import { input, password, confirm } from '@inquirer/prompts'
import { Scrypt } from '@adonisjs/hash/drivers/scrypt'
import { randomUUID } from 'node:crypto'
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

async function main() {
  console.log('\n==============================')
  console.log(' SSP Motor Trading')
  console.log(' First Admin Account Setup')
  console.log('==============================\n')

  const fullName = (await input({
    message: 'Full name:',
    validate: value => value.trim().length >= 2
      || 'Enter a valid name'
  })).trim()

  const username = (await input({
    message: 'Username:',
    default: 'admin',
    validate: value => /^[a-zA-Z0-9_.-]{3,32}$/.test(value)
      || 'Use 3-32 letters, numbers, dots, hyphens or underscores'
  })).toLowerCase()

  const email = (await input({
    message: 'Email address:',
    validate: value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
      || 'Enter a valid email address'
  })).toLowerCase()

  const plainPassword = await password({
    message: 'Password:',
    mask: '*',
    validate: value => value.length >= 15
      || 'Password must contain at least 15 characters'
  })

  const confirmPassword = await password({
    message: 'Confirm password:',
    mask: '*'
  })

  if (plainPassword !== confirmPassword) {
    throw new Error('Passwords do not match')
  }

  console.log('\nAccount details:')
  console.log(`Name: ${fullName}`)
  console.log(`Username: ${username}`)
  console.log(`Email: ${email}`)
  console.log('Role: Admin')
  console.log('Database: ssp-db (local)')

  const proceed = await confirm({
    message: 'Create this Admin account?',
    default: false
  })

  if (!proceed) {
    console.log('Account creation cancelled.')
    return
  }

  const scrypt = new Scrypt({})
  const passwordHash = await scrypt.make(plainPassword)

  const id = randomUUID()

  const sqlValue = value =>
    "'" + value.replaceAll("'", "''") + "'"

  const sql = `
    INSERT INTO users (
      id,
      full_name,
      username,
      email,
      password_hash,
      role,
      is_active,
      must_change_password
    )
    SELECT
      ${sqlValue(id)},
      ${sqlValue(fullName)},
      ${sqlValue(username)},
      ${sqlValue(email)},
      ${sqlValue(passwordHash)},
      'admin',
      1,
      0
    WHERE NOT EXISTS (
      SELECT 1 FROM users WHERE role = 'admin'
    );

    SELECT id, username, role
    FROM users
    WHERE role = 'admin';
  `

  const tempDir = mkdtempSync(join(tmpdir(), 'ssp-admin-'))
  const sqlFile = join(tempDir, 'admin.sql')

  try {
    writeFileSync(sqlFile, sql, { mode: 0o600 })

    const wrangler = join(
      process.cwd(),
      'node_modules',
      'wrangler',
      'bin',
      'wrangler.js'
    )

    const output = execFileSync(process.execPath, [
      wrangler,
      'd1',
      'execute',
      'ssp-db',
      '--local',
      '--file',
      sqlFile,
      '--json'
    ], { encoding: 'utf8' })

    const results = JSON.parse(output)
    const accounts = results.flatMap(result => result.results ?? [])

    if (accounts.some(account => account.id === id)) {
      console.log('\nAdmin account created successfully!')
      console.log(`Username: ${username}`)
    } else {
      console.log('\nAn Admin account already exists.')
      console.log('No additional account was created.')
    }
  } finally {
    rmSync(tempDir, { recursive: true, force: true })
  }
}

main().catch(error => {
  console.error('\nSetup failed:', error.message)
  process.exitCode = 1
})

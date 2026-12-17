import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

type Config = Record<string, unknown>

const requiredLimits = [
  'INVITATION_ACTIVATION_LIMIT', 'TOTP_ENROLLMENT_LIMIT', 'LOCAL_LOGIN_LIMIT',
  'PASSWORD_RESET_LIMIT', 'PUBLIC_ENQUIRY_LIMIT', 'PUBLIC_APPOINTMENT_LIMIT',
  'PUBLIC_IMPORT_REQUEST_LIMIT', 'PUBLIC_IMPORT_TRACKING_LIMIT', 'LOGIN_IP_LIMIT',
]

function record(value: unknown): Config {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Config : {}
}

function entries(value: unknown): Config[] {
  return Array.isArray(value) ? value.map(record) : []
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function configured(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && !value.includes('REPLACE_WITH')
    && !value.includes('replace.example.test') && !value.endsWith('-local')
}

export function validateRemoteConfigs(stagingInput: unknown, productionInput?: unknown): string[] {
  const errors: string[] = []
  const seen = new Map<string, string>()
  const configs: Array<readonly ['staging' | 'production', unknown]> = [['staging', stagingInput]]
  if (productionInput !== undefined) configs.push(['production', productionInput])

  for (const [label, input] of configs) {
    const config = record(input)
    const vars = record(config.vars)
    const worker = text(config.name)
    const database = entries(config.d1_databases).find(item => item.binding === 'DB')
    const publicBucket = entries(config.r2_buckets).find(item => item.binding === 'PUBLIC_FILES')
    const privateBucket = entries(config.r2_buckets).find(item => item.binding === 'PRIVATE_FILES')

    for (const [kind, value] of [
      ['Worker name', worker],
      ['D1 ID', database?.database_id],
      ['public R2 bucket', publicBucket?.bucket_name],
      ['private R2 bucket', privateBucket?.bucket_name],
    ] as const) {
      if (!configured(value) || value === '00000000-0000-4000-8000-000000000001') {
        errors.push(`${label}: ${kind} is missing, local, or a placeholder`)
      } else {
        const previous = seen.get(value)
        if (previous) errors.push(`${label}: ${kind} shares a resource with ${previous}`)
        else seen.set(value, `${label} ${kind}`)
      }
    }

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(text(database?.database_id))) {
      errors.push(`${label}: D1 ID must be a UUID`)
    }

    const databaseName = text(database?.database_name)
    if (!configured(databaseName) || (label === 'production' && databaseName !== 'ssp-db')
      || (label === 'staging' && databaseName === 'ssp-db')) {
      errors.push(`${label}: D1 database name is missing or uses the production name incorrectly`)
    }
    if (database?.migrations_dir !== 'database/migrations') {
      errors.push(`${label}: D1 migrations directory is missing`)
    }

    const origin = text(vars.AUTH_APP_ORIGIN)
    let hostname = ''
    try {
      const url = new URL(origin)
      if (url.protocol !== 'https:' || url.origin !== origin || url.pathname !== '/' || url.search || url.hash
        || url.username || url.password || url.hostname.endsWith('.test')) throw new Error('invalid origin')
      hostname = url.hostname
    } catch {
      errors.push(`${label}: AUTH_APP_ORIGIN must be an exact non-test HTTPS origin`)
    }

    if (vars.INVITATION_EMAIL_APP_ORIGIN !== origin || vars.PASSWORD_RESET_EMAIL_APP_ORIGIN !== origin) {
      errors.push(`${label}: account email origins must match AUTH_APP_ORIGIN`)
    }
    if (!hostname || vars.TURNSTILE_EXPECTED_HOSTNAME !== hostname || !configured(vars.TURNSTILE_SITE_KEY)) {
      errors.push(`${label}: Turnstile hostname or site key is missing or mismatched`)
    }
    if (vars.ENABLE_AUTH_SESSIONS !== 'false' && vars.ENABLE_AUTH_SESSIONS !== 'true') {
      errors.push(`${label}: ENABLE_AUTH_SESSIONS must be explicitly true or false`)
    }
    if (Object.keys(vars).some(key => key.startsWith('ENABLE_LOCAL_') || key === 'LOCAL_SESSION_ORIGIN')) {
      errors.push(`${label}: local authentication settings are forbidden`)
    }
    if (['BREVO_API_KEY', 'TURNSTILE_SECRET', 'TOTP_ENCRYPTION_KEY'].some(key => key in vars)) {
      errors.push(`${label}: secrets must not appear in vars`)
    }

    const limits = entries(config.ratelimits)
    for (const name of requiredLimits) {
      const limit = limits.find(item => item.name === name)
      const namespace = text(limit?.namespace_id)
      if (!/^[1-9]\d*$/.test(namespace)) {
        errors.push(`${label}: ${name} needs a positive numeric namespace ID`)
      } else {
        const previous = seen.get(`rate:${namespace}`)
        if (previous) errors.push(`${label}: ${name} shares a rate-limit namespace with ${previous}`)
        else seen.set(`rate:${namespace}`, `${label} ${name}`)
      }
    }
  }

  if (productionInput !== undefined) {
    const stagingVars = record(record(stagingInput).vars)
    const productionVars = record(record(productionInput).vars)
    if (stagingVars.AUTH_APP_ORIGIN === productionVars.AUTH_APP_ORIGIN) {
      errors.push('staging and production must use different application origins')
    }
    if (stagingVars.TURNSTILE_SITE_KEY === productionVars.TURNSTILE_SITE_KEY) {
      errors.push('staging and production must use different Turnstile site keys')
    }
  }

  return errors
}

function loadConfig(path: string): unknown {
  const parsed = ts.parseConfigFileTextToJson(path, readFileSync(path, 'utf8'))
  if (parsed.error) throw new Error(`Cannot parse ${path}`)
  return parsed.config
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [stagingPath, productionPath] = process.argv.slice(2)
  if (!stagingPath) {
    console.error('Usage: tsx scripts/validate-remote-config.ts <staging.jsonc> [production.jsonc]')
    process.exitCode = 1
  } else {
    try {
      const errors = validateRemoteConfigs(
        loadConfig(stagingPath),
        productionPath ? loadConfig(productionPath) : undefined,
      )
      if (errors.length) {
        for (const error of errors) console.error(error)
        process.exitCode = 1
      } else {
        console.info('Remote configuration isolation checks passed')
      }
    } catch (error) {
      console.error(error instanceof Error ? error.message : 'Could not read configurations')
      process.exitCode = 1
    }
  }
}

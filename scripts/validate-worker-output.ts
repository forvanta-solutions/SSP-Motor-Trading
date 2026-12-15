import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

type Config = Record<string, unknown>

function record(value: unknown): Config {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Config : {}
}

function items(value: unknown): Config[] {
  return Array.isArray(value) ? value.map(record) : []
}

function byBinding(value: unknown, binding: string): Config | undefined {
  return items(value).find(item => item.binding === binding)
}

function byName(value: unknown, name: string): Config | undefined {
  return items(value).find(item => item.name === name)
}

export function validateWorkerOutput(sourceInput: unknown, builtInput: unknown): string[] {
  const source = record(sourceInput)
  const built = record(builtInput)
  const errors: string[] = []

  if (built.name !== source.name || !built.name) errors.push('Worker name changed or is missing')
  if (typeof built.main !== 'string' || !built.main || record(built.assets).binding !== 'ASSETS') {
    errors.push('Generated Worker entry point or assets binding is missing')
  }

  const expectedDb = byBinding(source.d1_databases, 'DB')
  const actualDb = byBinding(built.d1_databases, 'DB')
  if (!expectedDb || !actualDb || actualDb.database_id !== expectedDb.database_id
    || actualDb.database_name !== expectedDb.database_name) {
    errors.push('DB binding was dropped or changed during generation')
  }

  for (const binding of ['PUBLIC_FILES', 'PRIVATE_FILES']) {
    const expected = byBinding(source.r2_buckets, binding)
    const actual = byBinding(built.r2_buckets, binding)
    if (!expected || !actual || actual.bucket_name !== expected.bucket_name) {
      errors.push(`${binding} binding was dropped or changed during generation`)
    }
  }

  for (const limit of items(source.ratelimits)) {
    const name = limit.name
    if (typeof name !== 'string') continue
    const actual = byName(built.ratelimits, name)
    const expectedSimple = record(limit.simple)
    const actualSimple = record(actual?.simple)
    if (!actual || actual.namespace_id !== limit.namespace_id
      || actualSimple.limit !== expectedSimple.limit || actualSimple.period !== expectedSimple.period) {
      errors.push(`${name} rate limit was dropped or changed during generation`)
    }
  }

  const sourceVars = record(source.vars)
  const builtVars = record(built.vars)
  for (const [key, value] of Object.entries(sourceVars)) {
    if (builtVars[key] !== value) errors.push(`${key} variable was dropped or changed during generation`)
  }

  if (JSON.stringify(record(built.triggers).crons) !== JSON.stringify(record(source.triggers).crons)) {
    errors.push('Scheduled triggers were dropped or changed during generation')
  }

  return errors
}

function loadConfig(path: string): unknown {
  const parsed = ts.parseConfigFileTextToJson(path, readFileSync(path, 'utf8'))
  if (parsed.error) throw new Error(`Cannot parse ${path}`)
  return parsed.config
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [sourcePath, builtPath] = process.argv.slice(2)
  if (!sourcePath || !builtPath) {
    console.error('Usage: tsx scripts/validate-worker-output.ts <reviewed-config.jsonc> <generated-wrangler.json>')
    process.exitCode = 1
  } else {
    try {
      const errors = validateWorkerOutput(loadConfig(sourcePath), loadConfig(builtPath))
      if (errors.length) {
        for (const error of errors) console.error(error)
        process.exitCode = 1
      } else {
        console.info('Generated Worker config preserved the reviewed bindings')
      }
    } catch (error) {
      console.error(error instanceof Error ? error.message : 'Could not read configurations')
      process.exitCode = 1
    }
  }
}

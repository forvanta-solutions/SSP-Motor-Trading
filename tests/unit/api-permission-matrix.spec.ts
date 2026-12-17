import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { expect, it } from 'vitest'

// Every API handler must declare how it is protected. Changing who can call an endpoint
// then shows up as a reviewed diff to tests/fixtures/api-permission-matrix.json.
const apiRoot = join(process.cwd(), 'server/api')

function handlers(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? handlers(path) : [path]
  })
}

function protection(source: string): string {
  const roles = /requireLocalRole\(\s*event,\s*\[([^\]]*)\]/.exec(source)
  if (roles) {
    return `roles:${roles[1]!.split(',').map(role => role.trim().replace(/'/g, '')).filter(Boolean).sort().join(',')}`
  }
  if (/\bsignIn\(/.test(source)) return 'public:sign-in'
  if (source.includes('requireLocalInvitationAdmin') || source.includes('requireLocalInvitationEmailRequest')) return 'roles:admin'
  if (/sessionCookieName/.test(source) && /resolveSession|revokeSession|changePassword|changePhone|session/.test(source)) {
    return 'signed-in'
  }
  if (source.includes('readLocalTotpEnrollmentRequest')) return 'totp-enrollment-token'
  if (/ENABLE_(D1|R2)_SMOKE_CHECK|ENABLE_PASSWORD_HASH_CHECK/.test(source)) return 'diagnostic-flag'
  if (/verifyTurnstile/.test(source)) return 'public:turnstile'
  return 'public'
}

it('matches the reviewed API permission matrix', () => {
  const matrix = Object.fromEntries(handlers(apiRoot)
    .map(path => [relative(apiRoot, path).replace(/\\/g, '/'), protection(readFileSync(path, 'utf8'))] as const)
    .sort(([a], [b]) => a.localeCompare(b)))
  const fixture = join(process.cwd(), 'tests/fixtures/api-permission-matrix.json')
  // Regenerate deliberately with UPDATE_PERMISSION_MATRIX=1 npm test, then review the diff.
  if (process.env.UPDATE_PERMISSION_MATRIX === '1') writeFileSync(fixture, `${JSON.stringify(matrix, null, 2)}\n`)
  const expected = JSON.parse(readFileSync(fixture, 'utf8'))

  expect(matrix).toEqual(expected)
})

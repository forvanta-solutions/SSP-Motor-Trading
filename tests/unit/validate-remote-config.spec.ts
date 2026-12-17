import { describe, expect, it } from 'vitest'
import { validateRemoteConfigs } from '../../scripts/validate-remote-config'

const names = [
  'INVITATION_ACTIVATION_LIMIT', 'TOTP_ENROLLMENT_LIMIT', 'LOCAL_LOGIN_LIMIT',
  'PASSWORD_RESET_LIMIT', 'PUBLIC_ENQUIRY_LIMIT', 'PUBLIC_APPOINTMENT_LIMIT',
  'PUBLIC_IMPORT_REQUEST_LIMIT', 'PUBLIC_IMPORT_TRACKING_LIMIT', 'LOGIN_IP_LIMIT',
]

function config(label: 'staging' | 'production') {
  const origin = `https://${label}.ssp.example.com`
  return {
    name: `ssp-${label}`,
    vars: {
      ENABLE_AUTH_SESSIONS: 'false',
      AUTH_APP_ORIGIN: origin,
      INVITATION_EMAIL_APP_ORIGIN: origin,
      PASSWORD_RESET_EMAIL_APP_ORIGIN: origin,
      TURNSTILE_EXPECTED_HOSTNAME: `${label}.ssp.example.com`,
      TURNSTILE_SITE_KEY: `site-key-${label}`,
    },
    d1_databases: [{
      binding: 'DB',
      database_name: label === 'production' ? 'ssp-db' : 'ssp-staging-db',
      database_id: label === 'staging'
        ? '11111111-1111-4111-8111-111111111111'
        : '22222222-2222-4222-8222-222222222222',
      migrations_dir: 'database/migrations',
    }],
    r2_buckets: [
      { binding: 'PUBLIC_FILES', bucket_name: `public-${label}` },
      { binding: 'PRIVATE_FILES', bucket_name: `private-${label}` },
    ],
    ratelimits: names.map((name, index) => ({
      name,
      namespace_id: String((label === 'staging' ? 500 : 600) + index),
    })),
  }
}

describe('remote configuration isolation', () => {
  it('accepts separate configured resources', () => {
    expect(validateRemoteConfigs(config('staging'), config('production'))).toEqual([])
  })

  it('validates staging before production resources exist', () => {
    expect(validateRemoteConfigs(config('staging'))).toEqual([])
  })

  it('rejects shared resources and rate-limit namespaces', () => {
    const staging = config('staging')
    const production = config('production')
    production.d1_databases[0]!.database_id = staging.d1_databases[0]!.database_id
    production.ratelimits[0]!.namespace_id = staging.ratelimits[0]!.namespace_id

    expect(validateRemoteConfigs(staging, production)).toEqual(expect.arrayContaining([
      expect.stringContaining('shares a resource'),
      expect.stringContaining('shares a rate-limit namespace'),
    ]))
  })

  it('rejects shared public configuration', () => {
    const staging = config('staging')
    const production = config('production')
    production.vars.AUTH_APP_ORIGIN = staging.vars.AUTH_APP_ORIGIN
    production.vars.INVITATION_EMAIL_APP_ORIGIN = staging.vars.AUTH_APP_ORIGIN
    production.vars.PASSWORD_RESET_EMAIL_APP_ORIGIN = staging.vars.AUTH_APP_ORIGIN
    production.vars.TURNSTILE_SITE_KEY = staging.vars.TURNSTILE_SITE_KEY

    expect(validateRemoteConfigs(staging, production)).toEqual(expect.arrayContaining([
      'staging and production must use different application origins',
      'staging and production must use different Turnstile site keys',
    ]))
  })

  it('rejects placeholders, test origins, and local-only settings', () => {
    const staging = config('staging')
    staging.d1_databases[0]!.database_id = 'REPLACE_WITH_D1_ID'
    staging.vars.AUTH_APP_ORIGIN = 'https://replace.example.test'
    const vars = staging.vars as Record<string, string>
    vars.ENABLE_LOCAL_SESSIONS = 'true'
    vars.BREVO_API_KEY = 'synthetic-secret'

    expect(validateRemoteConfigs(staging, config('production'))).toEqual(expect.arrayContaining([
      expect.stringContaining('D1 ID is missing'),
      expect.stringContaining('exact non-test HTTPS origin'),
      expect.stringContaining('local authentication settings are forbidden'),
      expect.stringContaining('secrets must not appear in vars'),
    ]))
  })
})

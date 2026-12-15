import { describe, expect, it } from 'vitest'
import { validateWorkerOutput } from '../../scripts/validate-worker-output'

const source = {
  name: 'ssp-staging',
  d1_databases: [{ binding: 'DB', database_id: 'staging-id', database_name: 'ssp-staging-db' }],
  r2_buckets: [
    { binding: 'PUBLIC_FILES', bucket_name: 'ssp-public-staging' },
    { binding: 'PRIVATE_FILES', bucket_name: 'ssp-private-staging' },
  ],
  ratelimits: [{ name: 'LOCAL_LOGIN_LIMIT', namespace_id: '501', simple: { limit: 5, period: 60 } }],
  vars: { AUTH_APP_ORIGIN: 'https://staging.ssp.example.com', ENABLE_AUTH_SESSIONS: 'false' },
  triggers: { crons: ['*/15 * * * *', '0 0 * * *'] },
}

function generated() {
  return structuredClone({
    ...source,
    main: 'index.mjs',
    assets: { binding: 'ASSETS', directory: '../public' },
  })
}

describe('generated Worker configuration', () => {
  it('accepts preserved bindings and generated entry point', () => {
    expect(validateWorkerOutput(source, generated())).toEqual([])
  })

  it('rejects missing or changed bindings', () => {
    const built = generated()
    built.d1_databases = []
    built.r2_buckets[1]!.bucket_name = 'wrong-bucket'
    built.ratelimits = []
    built.vars.AUTH_APP_ORIGIN = 'https://wrong.example.com'
    built.triggers.crons = []

    expect(validateWorkerOutput(source, built)).toEqual(expect.arrayContaining([
      expect.stringContaining('DB binding'),
      expect.stringContaining('PRIVATE_FILES binding'),
      expect.stringContaining('LOCAL_LOGIN_LIMIT rate limit'),
      expect.stringContaining('AUTH_APP_ORIGIN variable'),
      expect.stringContaining('Scheduled triggers'),
    ]))
  })

  it('rejects the current binding-free generated baseline', () => {
    expect(validateWorkerOutput(source, {
      name: 'ssp-staging', main: 'index.mjs', assets: { binding: 'ASSETS' },
    })).toEqual(expect.arrayContaining([
      expect.stringContaining('DB binding'),
      expect.stringContaining('PUBLIC_FILES binding'),
    ]))
  })
})

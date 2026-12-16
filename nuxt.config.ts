import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { validateRemoteConfigs } from './scripts/validate-remote-config'

if (process.env.SSP_BUILD_TARGET && process.env.SSP_BUILD_TARGET !== 'staging') {
  throw new Error('Unknown SSP build target.')
}

const stagingConfig = process.env.SSP_BUILD_TARGET === 'staging'
  ? ts.parseConfigFileTextToJson('wrangler.staging.jsonc', readFileSync('wrangler.staging.jsonc', 'utf8'))
  : null

if (stagingConfig?.error) throw new Error('The staging Wrangler config could not be parsed.')
if (stagingConfig) {
  const errors = validateRemoteConfigs(stagingConfig.config)
  if (errors.length) throw new Error(`Staging Wrangler config is incomplete: ${errors.join('; ')}`)
}

export default defineNuxtConfig({
  compatibilityDate: '2026-12-08',
  modules: ['@nuxt/ui', '@nuxt/eslint'],
  css: ['~/assets/css/main.css'],

  ui: {
    colorMode: false,
  },

  nitro: {
    preset: 'cloudflare_module',
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
      ...(stagingConfig ? { wrangler: stagingConfig.config } : {}),
    },
  },
})

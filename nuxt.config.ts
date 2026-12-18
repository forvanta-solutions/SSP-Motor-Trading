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
  css: ['~/assets/css/main.css', '~/assets/css/public-intro.css'],

  app: {
    // Public pages fade between each other; the CSS lives in public-intro.css and only targets the public layout.
    pageTransition: { name: 'ssp-page', mode: 'out-in' },
    head: {
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
      meta: [{ name: 'theme-color', content: '#000000' }],
    },
  },

  ui: {
    colorMode: false,
  },

  // Resolve fonts from the installed @fontsource packages so builds never depend on font CDNs.
  fonts: {
    families: [
      // Inter for text and Archivo for headings, on the public website and the internal system.
      { name: 'Inter', provider: 'npm', weights: [400, 500, 600, 700] },
      { name: 'Archivo', provider: 'npm', weights: [600, 700, 800, 900], styles: ['normal', 'italic'] },
    ],
  },

  routeRules: {
    '/**': {
      headers: {
        'Content-Security-Policy': [
          "default-src 'self'",
          // Nuxt hydration payloads are inline scripts; Turnstile loads from Cloudflare.
          "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "font-src 'self' data:",
          // Nuxt Icon falls back to the Iconify API when an icon is not bundled.
          "connect-src 'self' https://api.iconify.design https://api2.iconify.design",
          'frame-src https://challenges.cloudflare.com',
          "frame-ancestors 'none'",
          "base-uri 'self'",
          "form-action 'self'",
          "object-src 'none'",
        ].join('; '),
        'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
      },
    },
  },

  // Public company details and finance rates. Override per environment with
  // NUXT_PUBLIC_COMPANY_PHONE, NUXT_PUBLIC_COMPANY_EMAIL, NUXT_PUBLIC_COMPANY_WHATSAPP,
  // NUXT_PUBLIC_COMPANY_ADDRESS, NUXT_PUBLIC_COMPANY_HOURS and NUXT_PUBLIC_FINANCE_TERMS (JSON).
  runtimeConfig: {
    public: {
      company: {
        phone: '+94 70 686 8788',
        whatsapp: '+94 70 686 8788',
        email: 'sspmotors.support@gmail.com',
        address: '96 Kandy - Colombo Rd, Sri Lanka',
        hours: 'Open every day, 8 AM to 10 PM',
      },
      financeTerms: [] as Array<{ id: string, label: string, months: number | null, monthlyPer100k: string }>,
    },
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

export default defineNuxtConfig({
  compatibilityDate: '2026-12-08',
  nitro: {
    preset: 'cloudflare_module',
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
    },
  },
})

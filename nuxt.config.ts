export default defineNuxtConfig({
  compatibilityDate: '2026-12-08',
  modules: ['@nuxt/ui', '@nuxt/eslint'],
  css: ['~/assets/css/main.css'],

  ui: {
    colorMode: false,
  },

  // Public company details and finance rates. Override per environment with
  // NUXT_PUBLIC_COMPANY_PHONE, NUXT_PUBLIC_COMPANY_EMAIL, NUXT_PUBLIC_COMPANY_WHATSAPP,
  // NUXT_PUBLIC_COMPANY_ADDRESS, NUXT_PUBLIC_COMPANY_HOURS and NUXT_PUBLIC_FINANCE_TERMS (JSON).
  runtimeConfig: {
    public: {
      company: { phone: '', whatsapp: '', email: '', address: '', hours: '' },
      financeTerms: [] as Array<{ id: string, label: string, months: number | null, monthlyPer100k: string }>,
    },
  },

  nitro: {
    preset: 'cloudflare_module',
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
    },
  },
})

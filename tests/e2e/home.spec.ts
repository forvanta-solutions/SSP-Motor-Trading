import { fetch, setup } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'

describe('home page', async () => {
  await setup({
    nuxtConfig: {
      nitro: { preset: 'node-server' },
    },
  })

  it('serves the SSP Motor Trading heading', async () => {
    const response = await fetch('/')

    expect(response.status).toBe(200)
    expect(await response.text()).toMatch(/<h1\b[^>]*>\s*SSP Motor Trading\s*<\/h1>/)
  })
})

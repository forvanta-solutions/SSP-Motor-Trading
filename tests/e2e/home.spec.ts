import { fetch, setup } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'

describe('home page', async () => {
  await setup({
    nuxtConfig: {
      nitro: { preset: 'node-server' },
    },
  })

  it('serves the public landing page without the Nuxt placeholder', async () => {
    const response = await fetch('/')

    expect(response.status).toBe(200)
    const html = await response.text()
    expect(html).toMatch(/<h1\b[^>]*>[\s\S]*?SSP Motor Trading[\s\S]*?Imported from Japan\.[\s\S]*?<\/h1>/)
    expect(html).toContain('id="main-content"')
    expect(html).toContain('id="makes"')
    expect(html).toContain('id="featured"')
    expect(html).toContain('id="services"')
    expect(html).toContain('aria-label="Search available vehicles"')
    expect(html).toContain('Team sign in')
    expect(html).not.toContain('Nuxt UI foundation is running')
  })
})

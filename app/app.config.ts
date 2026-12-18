// Internal system look: the same SSP red, ink and rounded buttons as the public website.
export default defineAppConfig({
  ui: {
    colors: {
      primary: 'brand',
      neutral: 'neutral',
    },
    button: {
      slots: { base: 'rounded-full font-semibold' },
    },
    card: {
      slots: { root: 'rounded-2xl' },
    },
    input: {
      slots: { base: 'rounded-lg' },
    },
    select: {
      slots: { base: 'rounded-lg' },
    },
    textarea: {
      slots: { base: 'rounded-lg' },
    },
    badge: {
      slots: { base: 'rounded-full' },
    },
  },
})

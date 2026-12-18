// Internal system look: the v1 staff portal's square-cornered controls and SSP red.
export default defineAppConfig({
  ui: {
    colors: {
      primary: 'brand',
      neutral: 'neutral',
    },
    button: {
      slots: { base: 'rounded-[.4rem] font-bold' },
    },
    card: {
      slots: {
        root: 'rounded-[.65rem] ring-[#d4d9de] shadow-[0_2px_8px_rgb(16_24_32/6%)]',
        header: 'border-[#e3e5e7]',
      },
    },
    input: {
      slots: { base: 'rounded-[.4rem]' },
    },
    select: {
      slots: { base: 'rounded-[.4rem]' },
    },
    textarea: {
      slots: { base: 'rounded-[.4rem]' },
    },
    badge: {
      slots: { base: 'rounded-[.2rem] font-bold uppercase' },
    },
    formField: {
      slots: { label: 'font-bold text-[#41464b]' },
    },
  },
})

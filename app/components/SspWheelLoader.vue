<script setup lang="ts">
const props = withDefaults(defineProps<{
  label?: string
  size?: 'sm' | 'md' | 'lg'
  showWordmark?: boolean
  /** A small wheel beside the label, for loading states inside a page. */
  inline?: boolean
}>(), { label: 'Loading…', size: 'md', showWordmark: false, inline: false })

const pixels = computed(() => props.inline ? 20 : ({ sm: 22, md: 56, lg: 96 })[props.size])
</script>

<template>
  <div role="status" aria-live="polite" class="flex text-ssp-muted" :class="inline ? 'flex-row items-center gap-2.5 py-2' : 'flex-col items-center justify-center gap-3'">
    <span class="relative block" :style="{ width: `${pixels}px`, height: `${pixels}px` }">
      <svg aria-hidden="true" viewBox="0 0 96 96" class="absolute inset-0 size-full">
        <circle cx="48" cy="48" r="40" fill="none" stroke="#121417" stroke-width="10" />
        <circle cx="48" cy="48" r="22" fill="none" stroke="#9ca1a8" stroke-width="3" />
        <circle cx="48" cy="48" r="6" fill="#121417" />
        <g stroke="#9ca1a8" stroke-width="3" stroke-linecap="round">
          <path d="M48 42V26" /><path d="M53.7 46.1l15.2-4.9" /><path d="M51.5 52.9l9.4 12.9" />
          <path d="M44.5 52.9l-9.4 12.9" /><path d="M42.3 46.1l-15.2-4.9" />
        </g>
      </svg>
      <svg aria-hidden="true" viewBox="0 0 96 96" class="ssp-spin absolute inset-0 size-full">
        <circle cx="48" cy="48" r="40" fill="none" stroke="#d4192c" stroke-width="10" stroke-linecap="round" stroke-dasharray="60 192" />
      </svg>
    </span>
    <span v-if="showWordmark" class="font-display text-[28px] font-black tracking-[-0.04em] text-ssp-ink italic">SSP</span>
    <span :class="size === 'sm' && !inline ? 'sr-only' : 'text-[15px]'">{{ label }}</span>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{ name: string }>()
// Icon set from the v1 staff dashboard.
const paths: Record<string, string> = {
  car: 'M3 13l2-6h14l2 6v6h-3v-3H6v3H3zM5 13h14M7 16h.01M17 16h.01',
  calendar: 'M5 4h14v17H5zM8 2v4M16 2v4M5 9h14M8 13h3M8 17h7',
  handover: 'M4 5h16v15H4zM8 3v4M16 3v4M8 12l2.5 2.5L16 9',
  box: 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10M9 5l8 4',
  document: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7',
  chat: 'M4 4h16v13H9l-5 4zM8 9h8M8 13h5',
  people: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21v-1a8 8 0 0 1 16 0v1zM17 4a4 4 0 0 1 0 7',
  chart: 'M4 19V5m0 14h16M7 15l4-4 3 2 5-6M16 7h3v3',
  tag: 'M3 12V5h7l11 11-7 7zM7.5 8.5h.01',
  payment: 'M3 6h18v13H3zM3 10h18M7 15h4',
  bell: 'M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  shield: 'M12 3l8 3v5c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6zM9 12l2 2 4-4',
}
const d = computed(() => paths[props.name] ?? paths.chart)
</script>

<template>
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="d" /></svg>
</template>

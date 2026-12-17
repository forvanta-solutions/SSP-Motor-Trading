<script setup lang="ts">
withDefaults(defineProps<{ tone?: 'dark' | 'light' }>(), { tone: 'dark' })
</script>

<template>
  <span class="inline-flex flex-col items-center leading-none" :class="tone === 'light' ? 'text-white' : 'text-ssp-ink'">
    <span class="font-display text-[30px] font-black tracking-[-0.05em] italic">
      SS<span class="text-ssp-red">P</span>
    </span>
    <span class="mt-0.5 font-display text-[9px] font-bold tracking-[0.32em] uppercase">Motor Trading</span>
  </span>
</template>

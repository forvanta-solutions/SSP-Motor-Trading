<script setup lang="ts">
const props = defineProps<{
  heading: string
  periodDays: number
  current: number
  previous: number
}>()

const scale = computed(() => Math.max(props.current, props.previous, 1))
const currentWidth = computed(() => `${props.current / scale.value * 100}%`)
const previousWidth = computed(() => `${props.previous / scale.value * 100}%`)
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">{{ heading }}</h2></template>
    <div class="space-y-5">
      <div class="space-y-1">
        <p class="text-sm">Last {{ periodDays }} days: <strong>{{ current }}</strong></p>
        <div class="h-3 rounded-full bg-[#e9ece5]" aria-hidden="true">
          <div class="h-3 rounded-full bg-[#3f6d59]" :style="{ width: currentWidth }" />
        </div>
      </div>
      <div class="space-y-1">
        <p class="text-sm">Previous {{ periodDays }} days: <strong>{{ previous }}</strong></p>
        <div class="h-3 rounded-full bg-[#e9ece5]" aria-hidden="true">
          <div class="h-3 rounded-full bg-[#a9b8a3]" :style="{ width: previousWidth }" />
        </div>
      </div>
    </div>
  </UCard>
</template>

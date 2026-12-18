<script setup lang="ts">
const props = defineProps<{ eyebrow: string, heading: string, periodDays: number, current: number, previous: number, to?: string, linkLabel?: string }>()
const scale = computed(() => Math.max(props.current, props.previous, 1))
const width = (value: number) => `${value ? Math.max(2, value / scale.value * 100) : 0}%`
</script>

<template>
  <section class="role-panel role-comparison-panel">
    <div class="role-panel-heading">
      <div>
        <p class="role-eyebrow">{{ eyebrow }}</p>
        <h3>{{ heading }}</h3>
        <span>Last {{ periodDays }} days compared with the {{ periodDays }} days before</span>
      </div>
      <NuxtLink v-if="to" :to="to">{{ linkLabel }} <b aria-hidden="true">→</b></NuxtLink>
    </div>
    <div class="role-comparison-total">
      <strong>{{ current }}</strong>
      <span>{{ current === previous ? 'Same as the previous period' : current > previous ? `Up ${current - previous} on the previous period` : `Down ${previous - current} on the previous period` }}</span>
    </div>
    <div class="role-comparison-bars">
      <div><span>Last {{ periodDays }} days</span><i><b :style="{ width: width(current) }" /></i><strong>{{ current }}</strong></div>
      <div><span>Previous {{ periodDays }} days</span><i><b class="is-previous" :style="{ width: width(previous) }" /></i><strong>{{ previous }}</strong></div>
    </div>
  </section>
</template>

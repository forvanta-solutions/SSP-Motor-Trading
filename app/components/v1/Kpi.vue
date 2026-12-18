<script setup lang="ts">
defineProps<{ label: string, value: string | number, detail: string, icon: string, accent?: boolean, to?: string }>()
</script>

<template>
  <article class="role-kpi" :class="{ 'is-accent': accent }">
    <span class="role-kpi-icon"><V1Icon :name="icon" /></span>
    <div>
      <span class="role-kpi-label">{{ label }}</span>
      <strong>{{ value }}</strong>
      <small>{{ detail }}</small>
    </div>
  </article>
</template>

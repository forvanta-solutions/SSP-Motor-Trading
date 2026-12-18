<script setup lang="ts">
import { dashboardPeriodOptions } from '../../../shared/validation/dashboard-period'

const props = defineProps<{ eyebrow: string, title: string, subtitle: string, chip: string }>()
const period = defineModel<string>('period')
const { data: profile } = useNuxtData<{ name?: string, username?: string }>('own-account-profile')
const firstName = computed(() => (profile.value?.name || profile.value?.username || '').split(' ')[0])
</script>

<template>
  <div class="role-dashboard-welcome">
    <div>
      <p class="role-eyebrow">{{ eyebrow }}</p>
      <h1 id="role-dashboard-title">{{ title }}</h1>
      <p>{{ firstName ? `Welcome back, ${firstName}. ` : '' }}Here is your authorized workspace at a glance.</p>
    </div>
    <div class="role-welcome-side">
      <label v-if="period !== undefined" class="role-period">
        <span>Comparison period</span>
        <select v-model="period">
          <option v-for="option in dashboardPeriodOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </label>
      <span class="role-account-chip">{{ props.chip }}</span>
    </div>
  </div>
  <section class="role-dashboard-hero">
    <div class="role-dashboard-brand">
      <NuxtLink to="/" class="brand-logo-link role-dashboard-logo" aria-label="SSP Motor Trading home">
        <img src="/brand/ssp-logo.webp" srcset="/brand/ssp-logo.webp 1x, /brand/ssp-logo@2x.webp 2x" alt="SSP Motor Trading" width="150" height="71">
      </NuxtLink>
      <span aria-hidden="true" />
    </div>
    <div class="role-dashboard-headline">
      <p>{{ eyebrow }}</p>
      <h2>SSP MOTOR TRADING</h2>
      <h3>{{ title }}</h3>
      <span>{{ subtitle }}</span>
    </div>
    <div class="role-dashboard-hero-mark" aria-hidden="true">SSP<i /></div>
  </section>
</template>

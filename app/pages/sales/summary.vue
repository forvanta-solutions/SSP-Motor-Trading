<script setup lang="ts">
import type { StaffSalesSummary } from '../../../shared/validation/sales-overview'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Sales summary', robots: 'noindex, nofollow' })

const { data, status, error, refresh } = await useFetch<StaffSalesSummary>('/api/sales-summary', { server: false })
</script>

<template>
  <main class="v1-page workspace-page reservation-page">
    <header class="workspace-hero">
      <p class="eyebrow">STAFF WORKSPACE</p>
      <h1>Sales summary</h1>
      <p class="workspace-description">How many sales are at each stage. Sales are created and managed by the MD and CEO.</p>
    </header>
    <p v-if="status === 'idle' || status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading sales summary…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>The sales summary could not be loaded</h2>
      <p role="alert">Check your session and permissions.</p>
      <p class="reservation-empty-actions">
        <NuxtLink v-if="error.statusCode === 401" class="primary-button" to="/sign-in">Sign in</NuxtLink>
        <button v-else-if="error.statusCode !== 403" type="button" class="inventory-secondary" @click="refresh()">Try again</button>
      </p>
    </div>
    <template v-else-if="data">
      <section class="inventory-stats sales-summary-stats" aria-label="Sales by stage">
        <div><span>Open drafts</span><strong>{{ data.open }}</strong></div>
        <div><span>Confirmed</span><strong>{{ data.confirmed }}</strong></div>
        <div><span>Completed handovers</span><strong>{{ data.completed }}</strong></div>
        <div><span>Expired or cancelled</span><strong>{{ data.closed }}</strong></div>
      </section>
      <p class="sales-summary-note">This summary shows record counts only. Prices, payments and commissions are not shown to staff.</p>
    </template>
  </main>
</template>

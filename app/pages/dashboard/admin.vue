<script setup lang="ts">
import { dashboardPeriodOptions } from '../../../shared/validation/dashboard-period'

definePageMeta({ layout: 'account', roles: ['admin'] })
useSeoMeta({ title: 'Technical dashboard | SSP Motor Trading', robots: 'noindex, nofollow' })

type AdminDashboard = {
  activeAccounts: number
  disabledAccounts: number
  pendingInvitations: number
  activeSessions: number
  activationComparison: { currentPeriod: number, previousPeriod: number }
}

const period = ref('30')
const { data, status, refresh } = await useFetch<AdminDashboard>('/api/dashboard/admin', {
  key: 'admin-technical-dashboard', query: { days: period }, server: false,
})

const cards = computed(() => data.value ? [
  { label: 'Active accounts', value: data.value.activeAccounts },
  { label: 'Disabled accounts', value: data.value.disabledAccounts },
  { label: 'Pending invitations', value: data.value.pendingInvitations },
  { label: 'Active sessions', value: data.value.activeSessions },
] : [])
</script>

<template>
  <UContainer class="max-w-screen-2xl space-y-9 py-6 sm:py-9">
    <div class="text-sm text-muted">Overview <span class="px-2">/</span> Technical dashboard</div>
    <div class="flex flex-wrap items-end justify-between gap-5">
      <div class="space-y-2">
        <h1 class="text-3xl font-semibold tracking-tight sm:text-4xl">Technical dashboard</h1>
        <p class="text-muted">Account and session summaries for system administration.</p>
      </div>
      <UButton to="/account/accounts" variant="outline">Manage accounts</UButton>
    </div>
    <UFormField label="Comparison period" class="w-full sm:w-44">
      <USelect v-model="period" :items="dashboardPeriodOptions" class="w-full" />
    </UFormField>
    <SspWheelLoader v-if="status === 'pending'" inline label="Loading technical summary…" />
    <div v-else-if="status === 'error'" role="alert" class="space-y-3">
      <p>Technical summary unavailable. Check your session and try again.</p>
      <UButton variant="outline" @click="refresh()">Retry</UButton>
    </div>
    <template v-else-if="data">
      <section class="space-y-4" aria-labelledby="admin-accounts">
        <h2 id="admin-accounts" class="text-xl font-semibold">Account activity</h2>
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <UCard v-for="card in cards" :key="card.label">
            <p class="text-sm text-muted">{{ card.label }}</p>
            <p class="mt-2 text-3xl font-semibold tabular-nums text-primary">{{ card.value }}</p>
          </UCard>
        </div>
      </section>
      <DashboardPeriodComparison
        heading="Account activations" :period-days="Number(period)"
        :current="data.activationComparison.currentPeriod"
        :previous="data.activationComparison.previousPeriod" />
    </template>
  </UContainer>
</template>

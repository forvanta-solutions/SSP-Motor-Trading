<script setup lang="ts">
import { dashboardPeriodOptions } from '../../../shared/validation/dashboard-period'

definePageMeta({ layout: 'account' })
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
  <UContainer class="space-y-8 py-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="space-y-2">
        <h1 class="text-3xl font-semibold">Technical dashboard</h1>
        <p class="text-sm text-muted">Account and session summaries for system administration.</p>
      </div>
      <UButton to="/account/accounts" variant="outline">Manage accounts</UButton>
    </div>
    <UFormField label="Comparison period" class="max-w-44">
      <USelect v-model="period" :items="dashboardPeriodOptions" />
    </UFormField>
    <p v-if="status === 'pending'" role="status">Loading technical summary…</p>
    <div v-else-if="status === 'error'" role="alert" class="space-y-3">
      <p>Technical summary unavailable. Check your session and try again.</p>
      <UButton variant="outline" @click="refresh()">Retry</UButton>
    </div>
    <template v-else-if="data">
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <UCard v-for="card in cards" :key="card.label">
          <p class="text-sm text-muted">{{ card.label }}</p>
          <p class="mt-2 text-3xl font-semibold">{{ card.value }}</p>
        </UCard>
      </div>
      <DashboardPeriodComparison
        heading="Account activations" :period-days="Number(period)"
        :current="data.activationComparison.currentPeriod"
        :previous="data.activationComparison.previousPeriod" />
    </template>
  </UContainer>
</template>

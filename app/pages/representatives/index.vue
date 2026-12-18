<script setup lang="ts">
import { formatLkrForDisplay } from '../../../shared/money/lkr'
import type { RepresentativeDirectoryPage } from '../../../shared/validation/representative-directory'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Representatives', robots: 'noindex, nofollow' })

const page = ref(1)
const searchInput = ref('')
const search = ref('')
const statusFilter = ref<'all' | 'active' | 'pending' | 'inactive'>('all')
const statusOptions: { label: string, value: typeof statusFilter.value }[] = [
  { label: 'All account statuses', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Invitation pending', value: 'pending' },
  { label: 'Deactivated', value: 'inactive' },
]
watch(statusFilter, () => { page.value = 1 }, { flush: 'sync' })

const { data, status, error, refresh } = await useFetch<RepresentativeDirectoryPage>('/api/representatives', {
  query: { page, search, status: statusFilter },
  server: false,
})
const selectedId = ref<string | null>(null)
const selected = computed(() => data.value?.representatives.find(rep => rep.id === selectedId.value)
  ?? data.value?.representatives[0] ?? null)

function applySearch() {
  page.value = 1
  search.value = searchInput.value.trim()
}

const statusLabels = { active: 'Active', pending: 'Invitation pending', inactive: 'Deactivated' } as const
</script>

<template>
  <main class="v1-page workspace-page reservation-page">
    <header class="workspace-hero">
      <p class="eyebrow">SALES TEAM</p>
      <h1>Representatives</h1>
      <p class="workspace-description">Read-only view of representative accounts and their sales. The Admin invites and deactivates accounts.</p>
    </header>
    <form class="reservation-toolbar" @submit.prevent="applySearch">
      <label>Search
        <span class="inventory-search-row">
          <input v-model="searchInput" type="search" maxlength="64" placeholder="Name, username or phone">
          <button type="submit" class="inventory-secondary" :disabled="status === 'pending'">Search</button>
        </span>
      </label>
      <label>Status
        <select v-model="statusFilter" :disabled="status === 'pending'">
          <option v-for="option in statusOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </label>
      <span v-if="data">{{ data.representatives.length }} {{ data.representatives.length === 1 ? 'profile' : 'profiles' }}</span>
    </form>
    <p v-if="status === 'idle' || status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading representatives…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>Representatives could not be loaded</h2>
      <p role="alert">Check your session and permissions.</p>
      <p class="reservation-empty-actions"><button type="button" class="inventory-secondary" @click="refresh()">Try again</button></p>
    </div>
    <template v-else-if="data">
      <div v-if="!data.representatives.length" class="reservation-empty" role="status">
        <h2>No representatives found</h2>
        <p>{{ search || statusFilter !== 'all' ? 'Try a different search or status.' : 'Representative accounts appear here once the Admin invites them.' }}</p>
      </div>
      <div v-else class="record-grid">
        <div class="staff-record-list">
          <button
            v-for="rep in data.representatives" :key="rep.id" type="button" class="staff-record rep-record"
            :class="{ 'is-selected': selected?.id === rep.id }" :aria-pressed="selected?.id === rep.id" @click="selectedId = rep.id"
          >
            <span class="rep-avatar" aria-hidden="true">{{ rep.name.charAt(0) }}</span>
            <span class="rep-record-text"><strong>{{ rep.name }}</strong><small>@{{ rep.username }}</small></span>
            <span class="reservation-status" :class="rep.status === 'active' ? 'is-active' : rep.status === 'pending' ? 'is-pending' : 'is-released'">{{ statusLabels[rep.status] }}</span>
          </button>
        </div>
        <section v-if="selected" class="staff-record-detail" aria-labelledby="rep-heading">
          <p class="public-eyebrow">PROFILE DETAIL</p>
          <h1 id="rep-heading">{{ selected.name }}</h1>
          <dl class="record-facts">
            <div><dt>Username</dt><dd>@{{ selected.username }}</dd></div>
            <div><dt>Phone</dt><dd>{{ selected.phone }}</dd></div>
            <div><dt>Email</dt><dd>{{ selected.email }}</dd></div>
            <div><dt>Account status</dt><dd>{{ statusLabels[selected.status] }}</dd></div>
            <div><dt>Confirmed sales</dt><dd>{{ selected.assignedSales }}</dd></div>
            <div><dt>Handed over</dt><dd>{{ selected.completedSales }}</dd></div>
            <div><dt>Approved commission</dt><dd>LKR {{ formatLkrForDisplay(selected.approvedCommissionMinor) }}</dd></div>
            <div><dt>Commission paid</dt><dd>LKR {{ formatLkrForDisplay(selected.paidCommissionMinor) }}</dd></div>
          </dl>
        </section>
      </div>
      <nav v-if="page > 1 || data.hasNextPage" class="inventory-pagination" aria-label="Representative pages">
        <button type="button" class="inventory-secondary" :disabled="page === 1" @click="page--">Previous</button>
        <span>Page {{ page }}</span>
        <button type="button" class="inventory-secondary" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</button>
      </nav>
    </template>
  </main>
</template>

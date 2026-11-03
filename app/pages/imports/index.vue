<script setup lang="ts">
import { businessTimeZone } from '../../../shared/time/colombo'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Company-stock import drafts', robots: 'noindex, nofollow' })

const page = ref(1)
const searchInput = ref('')
const search = ref('')
const { data, status, error, refresh } = await useFetch('/api/imports', {
  method: 'GET',
  query: { page, search },
  server: false,
})

function applySearch() {
  page.value = 1
  search.value = searchInput.value.trim()
}

function clearSearch() {
  searchInput.value = ''
  applySearch()
}

const createdFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: businessTimeZone,
})
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-5 px-4 py-10">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold">Company-stock import drafts</h1>
      <UButton v-if="data && !error" to="/imports/new">New import</UButton>
    </div>
    <form v-if="data && !error" class="flex flex-wrap items-end gap-3" @submit.prevent="applySearch">
      <UFormField label="Import reference">
        <UInput v-model="searchInput" type="search" :maxlength="32" />
      </UFormField>
      <UButton type="submit" :disabled="status === 'pending'">Search</UButton>
      <UButton v-if="search" type="button" variant="ghost" :disabled="status === 'pending'" @click="clearSearch">
        Clear
      </UButton>
    </form>
    <p v-if="status === 'idle' || status === 'pending'" role="status">Loading import drafts…</p>
    <div v-else-if="error" class="space-y-3">
      <p role="alert">Import drafts could not be loaded. Check your session and permissions.</p>
      <UButton v-if="error.statusCode === 401" to="/sign-in">Sign in</UButton>
      <UButton v-else-if="error.statusCode !== 403" variant="outline" @click="refresh()">Try again</UButton>
    </div>
    <template v-else-if="data">
      <p v-if="!data.drafts.length" role="status">
        {{ search ? 'No drafts match that reference.' : 'No import drafts on this page.' }}
      </p>
      <ul v-else class="divide-y divide-default">
        <li v-for="draft in data.drafts" :key="draft.id" class="space-y-1 py-3">
          <p class="font-medium">{{ draft.reference }}</p>
          <p class="whitespace-pre-wrap break-words">{{ draft.vehicleRequirements }}</p>
          <p class="text-sm text-muted">Created {{ createdFormatter.format(draft.createdAt) }} (Sri Lanka time)</p>
        </li>
      </ul>
      <nav v-if="page > 1 || data.hasNextPage" class="flex items-center gap-3" aria-label="Import draft pages">
        <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
        <span>Page {{ page }}</span>
        <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000" @click="page++">Next</UButton>
      </nav>
    </template>
  </main>
</template>

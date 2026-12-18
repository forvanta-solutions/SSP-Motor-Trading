<script setup lang="ts">
definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Import payments', robots: 'noindex, nofollow' })

const { data: session } = await useFetch('/api/auth/session', {
  key: 'account-layout-session', server: false,
})
const isManager = computed(() => session.value?.role === 'manager')
const page = ref(1)
const searchInput = ref('')
const search = ref('')
const selectedReference = ref<string | null>(null)
const { data, status, execute } = await useFetch('/api/imports/payment-candidates', {
  key: 'import-payment-candidates', query: { page, search }, server: false, immediate: false,
})
watch(isManager, (value) => { if (value) void execute() }, { immediate: true })

function applySearch() {
  page.value = 1
  search.value = searchInput.value.trim()
}
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-5 px-4 py-10">
    <template v-if="isManager">
      <h1 class="text-2xl font-semibold">Import payments</h1>
      <p class="text-muted">Select a customer-specific import to record or review payments.</p>
      <form class="flex flex-wrap items-end gap-2" @submit.prevent="applySearch">
        <UFormField label="Import reference">
          <UInput v-model="searchInput" type="search" :maxlength="32" />
        </UFormField>
        <UButton type="submit">Search</UButton>
      </form>
      <SspWheelLoader v-if="status === 'pending'" inline label="Loading imports…" />
      <p v-else-if="status === 'error'" role="alert">Import payments are unavailable. Check your session.</p>
      <template v-else-if="data">
        <p v-if="!data.imports.length" role="status">No customer-specific imports match.</p>
        <ul v-else class="divide-y divide-default">
          <li v-for="item in data.imports" :key="item.id" class="flex flex-wrap items-center justify-between gap-3 py-3">
            <span>{{ item.reference }} · {{ item.cancelledAt ? 'Cancelled' : item.status }}</span>
            <UButton variant="outline" :aria-label="`Payments for ${item.reference}`" @click="selectedReference = item.reference">Payments</UButton>
          </li>
        </ul>
        <nav class="flex gap-2" aria-label="Import payment pages">
          <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
          <span>Page {{ page }}</span>
          <UButton variant="outline" :disabled="!data.hasNextPage" @click="page++">Next</UButton>
        </nav>
      </template>
    </template>
    <ImportPaymentWorkspace v-else />
    <UModal :open="selectedReference !== null" scrollable :dismissible="false" :close="false" :title="selectedReference ? `Payments for ${selectedReference}` : 'Import payments'" :ui="{ content: 'sm:max-w-3xl' }">
      <template #body>
        <ImportPaymentWorkspace v-if="selectedReference" :key="selectedReference" :initial-reference="selectedReference" embedded @close="selectedReference = null" />
      </template>
    </UModal>
  </main>
</template>

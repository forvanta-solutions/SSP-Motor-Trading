<script setup lang="ts">
import type { CustomerDetails } from '../../../shared/types/customer-details'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Customer details', robots: 'noindex, nofollow' })

const route = useRoute()
const { data: session } = useNuxtData<{ role: string }>('account-layout-session')
const canDownloadId = computed(() => session.value?.role === 'ceo' || session.value?.role === 'manager')
const customerId = computed(() => encodeURIComponent(String(route.params.customerId)))
const endpoint = computed(() => `/api/customers/${customerId.value}` as const)
const { data: customer, status, error, refresh } = await useAsyncData('internal-customer-details', () =>
  $fetch<CustomerDetails>(endpoint.value, { method: 'GET' }), {
  server: false,
  watch: [customerId],
})
</script>

<template>
  <main class="mx-auto max-w-xl space-y-4 px-4 py-10">
    <NuxtLink to="/customers" class="text-primary underline">Back to customer lookup</NuxtLink>
    <UCard>
      <template #header>
        <h1 class="text-xl font-semibold">Customer details</h1>
      </template>
      <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading customer…" />
      <p v-else-if="error" role="alert">
        {{ error.statusCode === 404 ? 'Customer not found.' : 'Customer details are unavailable. Check your session and permissions.' }}
      </p>
      <dl v-else-if="customer" class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3">
        <dt>Reference</dt>
        <dd>{{ customer.reference }}</dd>
        <dt>Status</dt>
        <dd>{{ customer.archived ? 'Archived' : 'Active' }}</dd>
        <dt>Full name</dt>
        <dd class="break-words">{{ customer.name }}</dd>
        <dt>Phone</dt>
        <dd class="break-words">{{ customer.phone }}</dd>
        <dt>Email</dt>
        <dd class="break-words">{{ customer.email }}</dd>
        <dt>Address</dt>
        <dd class="whitespace-pre-wrap break-words">{{ customer.address ?? 'Not recorded' }}</dd>
      </dl>
    </UCard>
    <CustomerRestoreForm
      v-if="customer?.archived && !error && session?.role === 'ceo'"
      :key="`customer-restore-${customerId}`"
      :customer-id="String(route.params.customerId)"
      :version="customer.version"
      :refreshing="status === 'pending'"
      @refresh="refresh()"
    />
    <CustomerContactEditor
      v-if="customer && !error && (canDownloadId || session?.role === 'staff')"
      :key="`contact-editor-${customerId}`"
      :customer-id="String(route.params.customerId)"
      :customer="customer"
      :refreshing="status === 'pending'"
      @refresh="refresh()"
    />
    <CustomerIdentityEditor
      v-if="customer && !error && canDownloadId"
      :key="`identity-editor-${customerId}`"
      :customer-id="String(route.params.customerId)"
      :version="customer.version"
      :refreshing="status === 'pending'"
      @refresh="refresh()"
    />
    <CustomerIdDocument
      v-if="status === 'success' && customer && (canDownloadId || session?.role === 'staff')"
      :key="customerId"
      :customer-id="String(route.params.customerId)"
      :can-download="canDownloadId"
    />
    <ContactHistory
      v-if="status === 'success' && customer && (canDownloadId || session?.role === 'staff')"
      :key="`contact-history-${customerId}`"
      scope="customers"
      :record-id="String(route.params.customerId)"
    />
  </main>
</template>

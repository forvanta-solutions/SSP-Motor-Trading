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
  <main class="v1-page workspace-page">
    <NuxtLink to="/customers" class="workspace-back">← Back to customer directory</NuxtLink>
    <p v-if="!customer && (status === 'idle' || status === 'pending')" class="public-state"><SspWheelLoader inline label="Loading customer…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>{{ error.statusCode === 404 ? 'Customer not found' : 'Customer unavailable' }}</h2>
      <p role="alert">{{ error.statusCode === 404 ? 'Customer not found.' : 'Customer details are unavailable. Check your session and permissions.' }}</p>
    </div>
    <div v-else-if="customer" class="record-grid">
      <div class="record-main">
        <section class="staff-record-detail" aria-labelledby="customer-heading">
          <p class="public-eyebrow">CUSTOMER DETAIL · {{ customer.reference }}</p>
          <h1 id="customer-heading">{{ customer.name }}</h1>
          <p>{{ [customer.phone, customer.email].filter(Boolean).join(' · ') }}</p>
          <dl class="record-facts">
            <div><dt>Status</dt><dd>{{ customer.archived ? 'Archived' : 'Active' }}</dd></div>
            <div><dt>Phone</dt><dd class="break-words">{{ customer.phone }}</dd></div>
            <div><dt>Email</dt><dd class="break-words">{{ customer.email }}</dd></div>
            <div><dt>Address</dt><dd class="whitespace-pre-wrap break-words">{{ customer.address ?? 'Not recorded' }}</dd></div>
          </dl>
        </section>
        <ContactHistory
          v-if="status === 'success' && (canDownloadId || session?.role === 'staff')"
          :key="`contact-history-${customerId}`"
          scope="customers"
          :record-id="String(route.params.customerId)"
        />
      </div>
      <div class="record-side">
        <CustomerRestoreForm
          v-if="customer.archived && session?.role === 'ceo'"
          :key="`customer-restore-${customerId}`"
          :customer-id="String(route.params.customerId)"
          :version="customer.version"
          :refreshing="status === 'pending'"
          @refresh="refresh()"
        />
        <CustomerContactEditor
          v-if="canDownloadId || session?.role === 'staff'"
          :key="`contact-editor-${customerId}`"
          :customer-id="String(route.params.customerId)"
          :customer="customer"
          :refreshing="status === 'pending'"
          @refresh="refresh()"
        />
        <CustomerIdentityEditor
          v-if="canDownloadId"
          :key="`identity-editor-${customerId}`"
          :customer-id="String(route.params.customerId)"
          :version="customer.version"
          :refreshing="status === 'pending'"
          @refresh="refresh()"
        />
        <CustomerIdDocument
          v-if="status === 'success' && (canDownloadId || session?.role === 'staff')"
          :key="customerId"
          :customer-id="String(route.params.customerId)"
          :can-download="canDownloadId"
        />
      </div>
    </div>
  </main>
</template>

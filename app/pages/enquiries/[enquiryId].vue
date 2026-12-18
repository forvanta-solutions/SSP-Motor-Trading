<script setup lang="ts">
import { businessTimeZone } from '../../../shared/time/colombo'
import type { EnquiryDetails } from '../../../shared/types/enquiry-inbox'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Enquiry details', robots: 'noindex, nofollow' })

const route = useRoute()
const endpoint = computed(() => `/api/enquiries/${encodeURIComponent(String(route.params.enquiryId))}` as const)
const { data: enquiry, status, error, refresh } = await useFetch<EnquiryDetails>(endpoint, {
  key: 'internal-enquiry-details',
  method: 'GET',
  server: false,
})
const { data: session } = await useFetch('/api/auth/session', {
  key: 'account-layout-session', server: false,
})
const channels = { 'walk-in': 'Walk-in', 'phone': 'Phone', 'website': 'Website', 'whatsapp': 'WhatsApp' }
const formatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: businessTimeZone,
})
</script>

<template>
  <main class="v1-page workspace-page">
    <NuxtLink to="/enquiries" class="workspace-back">← Back to enquiries inbox</NuxtLink>
    <p v-if="status === 'idle' || status === 'pending'" class="public-state"><SspWheelLoader inline label="Loading enquiry…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>{{ error.statusCode === 404 ? 'Enquiry not found' : 'Enquiry unavailable' }}</h2>
      <p role="alert">{{ error.statusCode === 404 ? 'Enquiry not found.' : 'Enquiry details are unavailable. Check your session and permissions.' }}</p>
    </div>
    <div v-else-if="enquiry" class="record-grid">
      <div class="record-main">
        <section class="staff-record-detail" aria-labelledby="enquiry-heading">
          <p class="public-eyebrow">{{ enquiry.reference }} · {{ channels[enquiry.channel] }}</p>
          <h1 id="enquiry-heading">{{ enquiry.name }}</h1>
          <p>{{ [enquiry.phone, enquiry.email].filter(Boolean).join(' · ') || 'No contact details recorded' }}</p>
          <p>Received {{ formatter.format(enquiry.createdAt) }}</p>
          <dl class="record-facts">
            <div><dt>Customer</dt><dd>{{ enquiry.customerReference ?? 'Not linked' }}</dd></div>
            <div><dt>Vehicle</dt><dd>{{ enquiry.vehicleReference ?? 'Not linked' }}</dd></div>
            <template v-if="enquiry.appointment">
              <div><dt>Appointment</dt><dd>{{ enquiry.appointment.kind === 'test_drive' ? 'Test drive' : 'Showroom visit' }}</dd></div>
              <div><dt>Preferred time</dt><dd>{{ formatter.format(enquiry.appointment.preferredAt) }}<small>requested, not confirmed</small></dd></div>
            </template>
            <template v-if="enquiry.importRequest">
              <div><dt>Import draft</dt><dd>{{ enquiry.importRequest.convertedImportReference ?? 'Not converted' }}</dd></div>
            </template>
          </dl>
          <h3>Customer message</h3>
          <p class="whitespace-pre-wrap">{{ enquiry.message || 'No message supplied.' }}</p>
          <template v-if="enquiry.importRequest">
            <h3>Import requirements</h3>
            <p class="whitespace-pre-wrap">{{ enquiry.importRequest.vehicleRequirements }}</p>
          </template>
        </section>
        <section v-if="enquiry.importRequest && ['ceo', 'staff'].includes(session?.role ?? '')" class="staff-record-detail">
          <p class="public-eyebrow">IMPORT WORKFLOW</p>
          <h2>Customer-specific import</h2>
          <p v-if="!enquiry.customerId">Link or register the customer before conversion.</p>
          <p v-else-if="enquiry.importRequest.convertedImportReference">Converted to {{ enquiry.importRequest.convertedImportReference }}.</p>
          <NuxtLink v-else class="primary-button record-inline-button" :to="{ path: '/imports/customer-specific/new', query: { enquiryId: enquiry.id } }">Prepare import draft from request</NuxtLink>
        </section>
        <ContactHistory
          v-if="status === 'success'"
          :key="`contact-history-${enquiry.id}`"
          scope="enquiries"
          :record-id="enquiry.id"
        />
      </div>
      <div class="record-side">
        <EnquiryCustomerPicker
          v-if="status === 'success' && !enquiry.customerReference"
          :key="enquiry.id"
          :enquiry-id="enquiry.id"
          @linked="refresh()"
        />
        <AppointmentDecisionHistory
          v-if="status === 'success' && enquiry.appointment"
          :enquiry-id="enquiry.id" :preferred-at="enquiry.appointment.preferredAt" :recipient-email="enquiry.email"
        />
        <EnquiryStatusHistory
          v-if="status === 'success'"
          :key="`status-history-${enquiry.id}`"
          :enquiry-id="enquiry.id"
        />
      </div>
    </div>
  </main>
</template>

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
  <main class="mx-auto max-w-2xl space-y-4 px-4 py-10">
    <NuxtLink to="/enquiries" class="text-primary underline">Back to enquiry inbox</NuxtLink>
    <UCard>
      <template #header>
        <h1 class="text-xl font-semibold">Enquiry details</h1>
      </template>
      <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading enquiry…" />
      <p v-else-if="error" role="alert">
        {{ error.statusCode === 404 ? 'Enquiry not found.' : 'Enquiry details are unavailable. Check your session and permissions.' }}
      </p>
      <dl v-else-if="enquiry" class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 break-words">
        <dt>Reference</dt>
        <dd>{{ enquiry.reference }}</dd>
        <dt>Name</dt>
        <dd>{{ enquiry.name }}</dd>
        <dt>Channel</dt>
        <dd>{{ channels[enquiry.channel] }}</dd>
        <dt>Received</dt>
        <dd>{{ formatter.format(enquiry.createdAt) }}</dd>
        <dt>Phone</dt>
        <dd>{{ enquiry.phone ?? 'Not recorded' }}</dd>
        <dt>Email</dt>
        <dd>{{ enquiry.email ?? 'Not recorded' }}</dd>
        <dt>Message</dt>
        <dd class="whitespace-pre-wrap">{{ enquiry.message }}</dd>
        <dt>Customer</dt>
        <dd>{{ enquiry.customerReference ?? 'Not linked' }}</dd>
        <dt>Vehicle</dt>
        <dd>{{ enquiry.vehicleReference ?? 'Not linked' }}</dd>
        <template v-if="enquiry.appointment">
          <dt>Appointment</dt>
          <dd>{{ enquiry.appointment.kind === 'test_drive' ? 'Test drive' : 'Showroom visit' }}</dd>
          <dt>Preferred time</dt>
          <dd>{{ formatter.format(enquiry.appointment.preferredAt) }}</dd>
        </template>
        <template v-if="enquiry.importRequest">
          <dt>Import requirements</dt>
          <dd class="whitespace-pre-wrap">{{ enquiry.importRequest.vehicleRequirements }}</dd>
          <dt>Import draft</dt>
          <dd>{{ enquiry.importRequest.convertedImportReference ?? 'Not converted' }}</dd>
        </template>
      </dl>
    </UCard>
    <UCard v-if="enquiry?.importRequest && ['ceo', 'staff'].includes(session?.role ?? '')">
      <template #header><h2 class="font-semibold">Customer-specific import</h2></template>
      <p v-if="!enquiry.customerId">Link or register the customer before conversion.</p>
      <p v-else-if="enquiry.importRequest.convertedImportReference">
        Converted to {{ enquiry.importRequest.convertedImportReference }}.
      </p>
      <UButton
        v-else :to="{ path: '/imports/customer-specific/new', query: { enquiryId: enquiry.id } }"
        variant="outline">Prepare import draft from request</UButton>
    </UCard>
    <AppointmentDecisionHistory
      v-if="status === 'success' && enquiry?.appointment"
      :enquiry-id="enquiry.id" :preferred-at="enquiry.appointment.preferredAt" :recipient-email="enquiry.email"
    />
    <EnquiryStatusHistory
      v-if="status === 'success' && enquiry"
      :key="`status-history-${enquiry.id}`"
      :enquiry-id="enquiry.id"
    />
    <EnquiryCustomerPicker
      v-if="status === 'success' && enquiry && !enquiry.customerReference"
      :key="enquiry.id"
      :enquiry-id="enquiry.id"
      @linked="refresh()"
    />
    <ContactHistory
      v-if="status === 'success' && enquiry"
      :key="`contact-history-${enquiry.id}`"
      scope="enquiries"
      :record-id="enquiry.id"
    />
  </main>
</template>
